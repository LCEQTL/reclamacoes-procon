// Funções compartilhadas: criptografia (AES-GCM + PBKDF2) e acesso à API do GitHub.
// Nada aqui guarda segredo: o token e a base ficam sempre cifrados no repositório.
const CRIPTO_ITER = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();

function b64(buf) {
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(str) { const s = atob(str); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

const _chaves = new Map();
async function derivarChave(senha, saltB64, iter = CRIPTO_ITER) {
  const id = senha.length + '|' + saltB64 + '|' + iter;
  if (_chaves.has(id) && _chaves.get(id).senha === senha) return _chaves.get(id).chave;
  const base = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey']);
  const chave = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: unb64(saltB64), iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  _chaves.set(id, { senha, chave });
  return chave;
}

// Cifra texto. Reaproveita o salt informado (evita re-derivar a chave a cada salvamento).
async function cifrar(texto, senha, saltB64) {
  saltB64 = saltB64 || b64(crypto.getRandomValues(new Uint8Array(16)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chave = await derivarChave(senha, saltB64);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, enc.encode(texto));
  return { v: 1, alg: 'AES-256-GCM/PBKDF2-SHA256', iter: CRIPTO_ITER, salt: saltB64, iv: b64(iv), ct: b64(ct) };
}
async function decifrar(pacote, senha) {
  const chave = await derivarChave(senha, pacote.salt, pacote.iter || CRIPTO_ITER);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(pacote.iv) }, chave, unb64(pacote.ct));
    return dec.decode(pt);
  } catch (e) { throw new Error('Palavra-chave incorreta.'); }
}

// arquivos binários (fotos): mesmo esquema, conteúdo em bytes
async function cifrarBytes(bytes, senha, saltB64) {
  saltB64 = saltB64 || b64(crypto.getRandomValues(new Uint8Array(16)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derivarChave(senha, saltB64), bytes);
  return { v: 1, alg: 'AES-256-GCM/PBKDF2-SHA256', iter: CRIPTO_ITER, salt: saltB64, iv: b64(iv), ct: b64(ct) };
}
async function decifrarBytes(pacote, senha) {
  const chave = await derivarChave(senha, pacote.salt, pacote.iter || CRIPTO_ITER);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(pacote.iv) }, chave, unb64(pacote.ct)));
}

// ---------- GitHub ----------
function GH(token, owner, repo) {
  const api = `https://api.github.com/repos/${owner}/${repo}`;
  async function req(metodo, caminho, corpo) {
    const r = await fetch(api + caminho, {
      method: metodo, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
                 ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    let json = null; try { json = await r.json(); } catch (e) {}
    if (!r.ok) { const err = new Error((json && json.message) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
    return json;
  }
  const utf8b64 = t => b64(enc.encode(t));
  return {
    req,
    async lerArquivo(caminho, ref) {
      try {
        const j = await req('GET', `/contents/${caminho}?ref=${encodeURIComponent(ref)}&_=${Date.now()}`);
        let texto;
        if (j.content) texto = dec.decode(unb64(j.content.replace(/\n/g, '')));
        else { // arquivos > 1 MB vêm sem "content": busca pelo blob
          const b = await req('GET', `/git/blobs/${j.sha}`);
          texto = dec.decode(unb64(b.content.replace(/\n/g, '')));
        }
        return { texto, sha: j.sha };
      } catch (e) { if (e.status === 404) return null; throw e; }
    },
    async gravarArquivo(caminho, ref, texto, sha, mensagem) {
      const corpo = { message: mensagem, content: utf8b64(texto), branch: ref };
      if (sha) corpo.sha = sha;
      const j = await req('PUT', `/contents/${caminho}`, corpo);
      return j.content.sha;
    },
    async apagarArquivo(caminho, ref, mensagem) {
      const j = await req('GET', `/contents/${caminho}?ref=${encodeURIComponent(ref)}&_=${Date.now()}`).catch(e => { if (e.status === 404) return null; throw e; });
      if (!j) return;
      await req('DELETE', `/contents/${caminho}`, { message: mensagem, sha: j.sha, branch: ref });
    },
    async branchExiste(ref) {
      try { await req('GET', `/git/ref/heads/${encodeURIComponent(ref)}`); return true; }
      catch (e) { if (e.status === 404) return false; throw e; }
    },
    // cria um branch órfão (sem o código do site) contendo apenas um arquivo
    async criarBranchOrfao(ref, caminho, texto, mensagem) {
      const arv = await req('POST', '/git/trees', { tree: [{ path: caminho, mode: '100644', type: 'blob', content: texto }] });
      const commit = await req('POST', '/git/commits', { message: mensagem, tree: arv.sha, parents: [] });
      await req('POST', '/git/refs', { ref: 'refs/heads/' + ref, sha: commit.sha });
    }
  };
}
