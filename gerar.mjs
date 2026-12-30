// Gera os SVGs do perfil a partir da API do GitHub. Sem dependências.
// Uso: GITHUB_TOKEN=... node gerar.mjs
// As linguagens dependem dos repositórios privados, que o token do Actions não vê.
// Para atualizá-las, rode na sua máquina: GITHUB_TOKEN=$(gh auth token) node gerar.mjs --linguagens
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'

const USUARIO = process.env.USUARIO || 'vagkaefer'
const NOME = 'Vagner Kaefer'
const SOBRE = 'Engenharia de computação e redes, Huawei HCIE. Chapecó, SC'
const AQUI = new URL('.', import.meta.url)
const FONTE = readFileSync(new URL('fontes/saira.woff2', AQUI)).toString('base64')
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
// Mínimo de contribuições no dia para acender cada uma das 8 luzes.
const DEGRAUS = [1, 5, 10, 20, 40, 80, 150, 250]
// As 12 cores de fibra do padrão ABNT, na ordem. Branca e preta mudam por tema para aparecerem no fundo.
const FIBRAS = ['#2da44e', '#e3b505', null, '#2f7df6', '#e5342b', '#8e54e9', '#96613a', '#f77fb5', null, '#8b949e', '#f5821f', '#22b8c5']
// Certificações: a trilha vira degraus; altura é o nível.
const TRILHA = [
  { sigla: 'HCNA', nome: 'Routing & Switching', ano: 2018, nivel: 1 },
  { sigla: 'HCIP', nome: 'Routing & Switching', ano: 2019, nivel: 2 },
  { sigla: 'HCIE', nome: 'R&S / Datacom', ano: 2021, nivel: 3, destaque: true },
  { sigla: 'HCSI', nome: 'Instrutor, nível HCIE', ano: 2021, nivel: 3 },
]
const OUTRAS = [
  ['AWS Partner: Accreditation (Technical)', 2022], ['Huawei HCSA Digital Power', 2021],
  ['Huawei HCPA Computing', 2021], ['Huawei HCIA Cloud Service', 2020],
  ['Huawei HCPP IP Network', 2020], ['eSecurity Advanced Penetration Test', 2016],
]
const TEMAS = {
  claro: { branca: '#c3ccd5', preta: '#1f2328', texto: '#1f2328', suave: '#59636e', lado: '#a32318', topo: '#ef6a58' },
  escuro: { branca: '#ffffff', preta: '#59636e', texto: '#f0f6fc', suave: '#9198a1', lado: '#8f1f15', topo: '#f27b69' },
}
const RACK = '#d8392b', FUNDO = '#3a0f0c', GAVETA = '#5a1a14', APAGADA = '#7d2a21', LUZ = '#fff0c2'
const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.')

async function api(query) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'perfil-svg' },
    body: JSON.stringify({ query, variables: { u: USUARIO } }),
  })
  const j = await r.json()
  if (!r.ok || j.errors) throw new Error(JSON.stringify(j.errors || j))
  return j.data.user.contributionsCollection
}

async function buscar() {
  const { contributionYears } = await api('query($u:String!){user(login:$u){contributionsCollection{contributionYears}}}')
  const dias = new Map(), anos = []
  for (const ano of contributionYears.sort()) {
    const c = (await api(`query($u:String!){user(login:$u){contributionsCollection(from:"${ano}-01-01T00:00:00Z",to:"${ano}-12-31T23:59:59Z"){contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`)).contributionCalendar
    anos.push({ ano, total: c.totalContributions })
    for (const s of c.weeks) for (const d of s.contributionDays) dias.set(d.date, d.contributionCount)
  }
  return { dias, anos }
}

// Soma os commits do dono do token pela linguagem principal de cada repositório.
// Grava só os totais por linguagem, sem nomes de repositórios.
async function contarLinguagens() {
  const gql = async (query, variables) => {
    const r = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'perfil-svg' },
      body: JSON.stringify({ query, variables }),
    })
    const j = await r.json()
    if (!r.ok || j.errors) throw new Error(JSON.stringify(j.errors || j))
    return j.data.viewer
  }
  const { id } = await gql('{viewer{id}}'), soma = {}
  for (let cursor = null; ;) {
    const { repositories: p } = await gql('query($c:String,$id:ID!){viewer{repositories(first:25,after:$c,isFork:false,affiliations:[OWNER,ORGANIZATION_MEMBER,COLLABORATOR],ownerAffiliations:[OWNER,ORGANIZATION_MEMBER,COLLABORATOR]){pageInfo{hasNextPage endCursor}nodes{primaryLanguage{name}defaultBranchRef{target{...on Commit{history(author:{id:$id}){totalCount}}}}}}}}', { c: cursor, id })
    for (const n of p.nodes) {
      const l = n.primaryLanguage?.name, q = n.defaultBranchRef?.target?.history?.totalCount || 0
      if (l && q) soma[l] = (soma[l] || 0) + q
    }
    if (!p.pageInfo.hasNextPage) break
    cursor = p.pageInfo.endCursor
  }
  return Object.entries(soma).sort((a, b) => b[1] - a[1])
}

function linguagens({ linguagens: todas }, tema, estreito) {
  const t = TEMAS[tema], W = estreito ? 400 : 846, prof = 5, x0 = 92, fim = 58, y0 = estreito ? 62 : 42, alt = 32
  const total = todas.reduce((s, l) => s + l[1], 0), seis = todas.slice(0, 6)
  const pct = n => `${(n / total * 100).toFixed(1).replace('.', ',')}%`
  let corpo = `<text class="f b" x="0" y="18" style="font-size:20px">Linguagens</text><text x="${estreito ? 0 : W}" y="${estreito ? 40 : 18}" text-anchor="${estreito ? 'start' : 'end'}">Commits, pela linguagem principal do repositório.</text>`
  seis.forEach(([nome, n], i) => {
    const y = y0 + i * alt, w = (W - x0 - fim - prof) * n / seis[0][1], forte = !i
    corpo += `<text class="f" x="0" y="${y + 15}" style="font-size:16px">${nome}</text><path fill="${forte ? t.topo : '#8f3a30'}" d="M${x0} ${y}l${prof}-${prof}h${w.toFixed(1)}l-${prof} ${prof}z"/><path fill="${forte ? t.lado : FUNDO}" d="M${(x0 + w).toFixed(1)} ${y}l${prof}-${prof}v20l-${prof} ${prof}z"/><path fill="${forte ? RACK : GAVETA}" d="M${x0} ${y}h${w.toFixed(1)}v20h-${w.toFixed(1)}z"/><text x="${(x0 + w + prof + 8).toFixed(1)}" y="${y + 15}" style="font-size:16px">${pct(n)}</text>`
  })
  return svg(W, y0 + seis.length * alt, t, 'Linguagens por commits: ' + seis.map(l => `${l[0]}, ${pct(l[1])}`).join('; '), corpo)
}

// Maior sequência de semanas (domingo a sábado) com ao menos uma contribuição.
function recordeSemanas(dias) {
  const semanas = new Map()
  for (const [data, n] of dias) {
    const k = Math.floor((Date.parse(data) / 864e5 + 4) / 7) // 1/1/1970 foi quinta
    semanas.set(k, (semanas.get(k) || 0) + n)
  }
  let recorde = 0, seguidas = 0
  for (const k of [...semanas.keys()].sort((a, b) => a - b)) {
    seguidas = semanas.get(k) ? seguidas + 1 : 0
    recorde = Math.max(recorde, seguidas)
  }
  return recorde
}

// Mesmo período que o GitHub mostra no perfil: de um ano atrás até hoje.
function ultimoAno(dias, hoje) {
  const d = new Date(hoje); d.setUTCFullYear(d.getUTCFullYear() - 1)
  const inicio = d.toISOString().slice(0, 10)
  let soma = 0
  for (const [data, n] of dias) if (data >= inicio && data <= hoje) soma += n
  return soma
}

const svg = (w, h, t, titulo, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${titulo}"><title>${titulo}</title><style>
@font-face{font-family:Saira;font-weight:400 800;src:url(data:font/woff2;base64,${FONTE}) format("woff2")}
text{font-family:Saira,"Segoe UI",sans-serif;font-size:15px;fill:${t.suave};font-variant-numeric:tabular-nums}
.f{fill:${t.texto}}.b{font-weight:600}
.on{animation:on .5s both steps(3)}.hoje{animation:pisca 1.6s infinite steps(2,jump-none)}
.pulso{stroke-dasharray:5 20;animation:passa 3s linear infinite}.led{animation:pisca 1s infinite steps(2,jump-none)}@keyframes passa{from{stroke-dashoffset:25}to{stroke-dashoffset:0}}
@keyframes on{from{opacity:0}}@keyframes pisca{50%{opacity:.25}}
@media(prefers-reduced-motion:reduce){.on,.hoje,.pulso,.led{animation:none}}
</style>${corpo}</svg>\n`

// Uma fibra liga cada mês a uma porta do roteador, com tráfego nos dois sentidos.
// Quanto mais contribuições no mês, mais rápidos os pulsos de luz.
function fibras(meses, t, W, y, estreito, xDe) {
  const prof = 9, max = Math.max(...meses, 1), yr = y + 112, rh = 50
  const rw = estreito ? 290 : 400, x = (W - prof - rw) / 2, vao = (rw - 40) / 12, f = v => v.toFixed(1)
  let vidro = '', luz = '', portas = '', leds = ''
  meses.forEach((n, i) => {
    const x0 = xDe(i), x1 = x + 20 + (i + .5) * vao, cor = FIBRAS[i] || (i === 2 ? t.branca : t.preta)
    const d = `M${f(x0)} ${y}C${f(x0)} ${y + 62} ${f(x1)} ${y + 34} ${f(x1)} ${yr - 10}`
    const seg = 5 - 3.8 * Math.sqrt(n / max), atraso = `animation-delay:-${(i * .37).toFixed(2)}s`
    vidro += `<path d="${d}" stroke="${cor}"/>`
    if (n) luz += `<path class="pulso" pathLength="100" d="${d}" stroke="${cor}" style="animation-duration:${seg.toFixed(2)}s;${atraso}${i % 2 ? ';animation-direction:reverse' : ''}"/>`
    portas += `<rect x="${f(x1 - 5)}" y="${yr - 12}" width="10" height="9" rx="1.5" fill="${cor}"/><rect x="${f(x1 - vao / 2 + 3)}" y="${yr + 13}" width="${f(vao - 6)}" height="14" rx="1.5" fill="${FUNDO}"/>`
    leds += `<rect class="${n ? 'led' : ''}" x="${f(x1 - 3)}" y="${yr + 34}" width="6" height="4" fill="${n ? LUZ : APAGADA}" style="animation-duration:${(seg / 3).toFixed(2)}s;${atraso}"/>`
  })
  const roteador = `<path fill="${t.topo}" d="M${x} ${yr}l${prof}-${prof}h${rw}l-${prof} ${prof}z"/><path fill="${t.lado}" d="M${x + rw} ${yr}l${prof}-${prof}v${rh}l-${prof} ${prof}z"/><path fill="${RACK}" d="M${x} ${yr}h${rw}v${rh}h-${rw}z"/>`
  return `<g fill="none" stroke-width="2" opacity=".38">${vidro}</g><g fill="none" stroke-width="3.6" stroke-linecap="round">${luz}</g>${roteador}${portas}${leds}`
}

// Um rack por mês, uma gaveta por dia, até 8 luzes por gaveta.
function racks({ dias, hoje, anos, recorde, noAno }, tema, estreito) {
  const t = TEMAS[tema], W = estreito ? 400 : 846, porLinha = estreito ? 6 : 12
  const prof = 7, vao = estreito ? 9 : 10
  const rw = (W - prof - vao * (porLinha - 1)) / porLinha, passo = 8, rh = 31 * passo + 12
  const [aH, mH] = hoje.split('-').map(Number)
  const y0 = estreito ? 184 : 122
  let corpo = ''
  const meses = []
  for (let i = 0; i < 12; i++) {
    const m0 = new Date(Date.UTC(aH, mH - 12 + i, 1)), ano = m0.getUTCFullYear(), m = m0.getUTCMonth()
    const x = (i % porLinha) * (rw + vao), y = y0 + Math.floor(i / porLinha) * (rh + 46)
    const ult = new Date(Date.UTC(ano, m + 1, 0)).getUTCDate()
    const lx = x + 9, passoLuz = (rw - 18) / 8, lw = passoLuz - 1.6
    meses.push(0)
    let gavetas = '', apagadas = '', luzes = '', extra = ''
    for (let d = 1; d <= ult; d++) {
      const data = `${ano}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      if (data > hoje) break
      const n = dias.get(data) || 0; meses[i] += n
      const gy = y + 6 + (d - 1) * passo
      gavetas += `M${(x + 5).toFixed(1)} ${gy + .5}h${(rw - 10).toFixed(1)}v7h-${(rw - 10).toFixed(1)}z`
      const acesas = DEGRAUS.filter(k => n >= k).length
      let on = ''
      for (let k = 0; k < 8; k++) {
        const p = `M${(lx + k * passoLuz).toFixed(1)} ${gy + 2.5}h${lw.toFixed(1)}v3h-${lw.toFixed(1)}z`
        if (k < acesas) on += p; else apagadas += p
      }
      if (data === hoje && on) extra = `<path class="hoje" fill="${LUZ}" d="${on}"/>`; else luzes += on
    }
    corpo += `<path fill="${t.topo}" d="M${x} ${y}l${prof}-${prof}h${rw}l-${prof} ${prof}z"/><path fill="${t.lado}" d="M${x + rw} ${y}l${prof}-${prof}v${rh}l-${prof} ${prof}z"/>`
      + `<path fill="${RACK}" d="M${x} ${y}h${rw}v${rh}h-${rw}z"/><path fill="${FUNDO}" d="M${x + 4} ${y + 5}h${rw - 8}v${rh - 10}h-${rw - 8}z"/>`
      + `<path fill="${GAVETA}" d="${gavetas}"/><path fill="${APAGADA}" d="${apagadas}"/><g class="on" style="animation-delay:${(i * .12).toFixed(2)}s"><path fill="${LUZ}" d="${luzes}"/>${extra}</g>`
      + `<text x="${x + rw / 2}" y="${y + rh + 20}" text-anchor="middle">${MESES[m]}</text>`
  }
  const yf = y0 + (estreito ? 2 : 1) * (rh + 46) - 14, H = yf + 172
  corpo += fibras(meses, t, W, yf, estreito, i => estreito ? (i + .5) * (W - prof) / 12 : i * (rw + vao) + rw / 2)
  const linhas = [`${num(anos.reduce((s, a) => s + a.total, 0))} contribuições desde ${anos[0].ano}`, `${num(noAno)} no último ano`, `Recorde de ${recorde} semanas seguidas`]
  const numeros = linhas.map((s, i) => `<text ${i ? '' : 'class="f b" '}x="${estreito ? 0 : W}" y="${(estreito ? 116 : 38) + i * (estreito ? 20 : 22)}" text-anchor="${estreito ? 'start' : 'end'}" style="font-size:${i ? 16 : 18}px">${s}</text>`).join('')
  const topo = estreito
    ? `<text class="f" x="0" y="40" style="font-size:42px;font-weight:700">${NOME}</text>${SOBRE.split('. ').map((s, i) => `<text x="0" y="${66 + i * 20}" style="font-size:16px">${s}</text>`).join('')}${numeros}`
    : `<text class="f" x="-2" y="50" style="font-size:58px;font-weight:700">${NOME}</text><text x="0" y="82" style="font-size:18px">${SOBRE}</text>${numeros}`
  return svg(W, H, t, `${NOME}. ${SOBRE}. ${linhas.join('. ')}`, topo + corpo)
}

function certificacoes(_, tema, estreito) {
  const t = TEMAS[tema], W = estreito ? 400 : 846, prof = 7
  const x3d = s => s.replace(/&/g, '&amp;')
  let corpo = `<text class="f b" x="0" y="18" style="font-size:20px">Certificações</text>`, y
  const bloco = (x, y, w, h, forte) => `<path fill="${forte ? t.topo : '#8f3a30'}" d="M${x} ${y}l${prof}-${prof}h${w}l-${prof} ${prof}z"/><path fill="${forte ? t.lado : '#3a0f0c'}" d="M${x + w} ${y}l${prof}-${prof}v${h}l-${prof} ${prof}z"/><path fill="${forte ? RACK : GAVETA}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`
  const txt = (x, y, s, tam, peso, fim) => `<text x="${x}" y="${y}" style="font-size:${tam}px;font-weight:${peso};fill:${peso > 500 ? '#fff' : LUZ}"${fim ? ' text-anchor="end"' : ''}>${x3d(s)}</text>`
  if (estreito) {
    TRILHA.forEach((c, i) => {
      const w = [301, 347, 393, 393][i], yy = 42 + i * 58
      corpo += bloco(0, yy, w, 46, c.destaque) + txt(12, yy + 32, c.sigla, 26, 700) + txt(92, yy + 29, c.nome, 15, 400) + txt(w - 10, yy + 29, String(c.ano), 15, 400, true)
    })
    y = 42 + 4 * 58 + 16
  } else {
    const w = (W - prof - 3 * 10) / 4, base = 192
    TRILHA.forEach((c, i) => {
      const h = 58 + c.nivel * 30, x = i * (w + 10), yy = base - h
      corpo += bloco(x, yy, w, h, c.destaque) + txt(x + 14, yy + 42, c.sigla, 38, 700) + txt(x + 14, yy + 66, c.nome, 16, 400) + txt(x + w - 12, yy + 40, String(c.ano), 16, 400, true)
    })
    y = base + 32
  }
  const cols = estreito ? 1 : 2, larg = estreito ? W : (W - 40) / 2
  OUTRAS.forEach(([nome, ano], i) => {
    const x = (i % cols) * (larg + 40), yy = y + Math.floor(i / cols) * 25
    corpo += `<text class="f" x="${x}" y="${yy}" style="font-size:16px">${x3d(nome)}</text><text x="${x + larg}" y="${yy}" text-anchor="end" style="font-size:16px">${ano}</text>`
  })
  return svg(W, y + (OUTRAS.length / cols - 1) * 25 + 12, t, x3d('Certificações. ' + TRILHA.map(c => `${c.sigla} ${c.nome}, ${c.ano}`).join('. ')), corpo)
}

// Uma linha por ano; cada luz vale um número fixo de contribuições.
function anosSvg({ anos }, tema, estreito) {
  const t = TEMAS[tema], W = estreito ? 400 : 846, x0 = 46, fim = 60
  const max = Math.max(...anos.map(a => a.total)), vale = Math.ceil(max / (estreito ? 45 : 110) / 50) * 50
  const passo = (W - x0 - fim) / Math.ceil(max / vale), alt = 20
  let corpo = `<text class="f b" x="0" y="18" style="font-size:20px">Desde ${anos[0].ano}, ano a ano</text><text x="${estreito ? 0 : W}" y="${estreito ? 40 : 18}" text-anchor="${estreito ? 'start' : 'end'}">Cada traço são até ${vale} contribuições.</text>`
  const y0 = estreito ? 56 : 36
  anos.forEach(({ ano, total }, i) => {
    const y = y0 + i * alt, n = Math.ceil(total / vale)
    let p = ''
    for (let k = 0; k < n; k++) p += `M${(x0 + k * passo).toFixed(1)} ${y + 3}h${(passo - 2).toFixed(1)}v13h-${(passo - 2).toFixed(1)}z`
    corpo += `<text x="0" y="${y + 15}">${ano}</text><path fill="${RACK}" d="${p}"/><text class="f" x="${(x0 + n * passo + 6).toFixed(1)}" y="${y + 15}">${num(total)}</text>`
  })
  return svg(W, y0 + anos.length * alt + 6, t, `Contribuições por ano: ${anos.map(a => `${a.ano}, ${num(a.total)}`).join('; ')}`, corpo)
}

const dados = await buscar()
dados.hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10) // horário de Brasília
dados.recorde = recordeSemanas(dados.dias)
dados.noAno = ultimoAno(dados.dias, dados.hoje)
const arq = new URL('linguagens.json', AQUI)
if (process.argv.includes('--linguagens') || !existsSync(arq)) writeFileSync(arq, JSON.stringify(await contarLinguagens(), null, 1) + '\n')
dados.linguagens = JSON.parse(readFileSync(arq, 'utf8'))
mkdirSync(new URL('svg/', AQUI), { recursive: true })
for (const tema of Object.keys(TEMAS)) for (const estreito of [false, true]) {
  const sufixo = `${tema}${estreito ? '-celular' : ''}.svg`
  writeFileSync(new URL(`svg/racks-${sufixo}`, AQUI), racks(dados, tema, estreito))
  writeFileSync(new URL(`svg/certificacoes-${sufixo}`, AQUI), certificacoes(dados, tema, estreito))
  writeFileSync(new URL(`svg/linguagens-${sufixo}`, AQUI), linguagens(dados, tema, estreito))
  writeFileSync(new URL(`svg/anos-${sufixo}`, AQUI), anosSvg(dados, tema, estreito))
}
console.log(dados.hoje, 'recorde:', dados.recorde, 'último ano:', dados.noAno, 'total:', dados.anos.reduce((s, a) => s + a.total, 0))
