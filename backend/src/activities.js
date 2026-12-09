// Com quem a pessoa quer fazer e de que assuntos ela gosta. Os mesmos ids existem no app (shared/core/Preferences.kt).
export const CONTEXTS = ['alone', 'partner', 'mother', 'father', 'sibling', 'friends', 'kids', 'work', 'family'];
export const THEMES = ['esporte', 'livros', 'cinema', 'musica', 'culinaria', 'viagem', 'arte', 'natureza', 'jogos', 'bemestar', 'aprender', 'casa', 'danca'];

const C = { s: 'alone', p: 'partner', m: 'mother', d: 'father', i: 'sibling', a: 'friends', f: 'kids', t: 'work', g: 'family' };

// [assunto, minutos, com quem (letras de C), título]. Assunto "geral" serve para qualquer pessoa.
const BANK = [
  // esporte
  ['esporte', 60, 'a', 'Jogue vôlei, futebol ou basquete com amigos'],
  ['esporte', 90, 'sap', 'Vá assistir a um jogo ao vivo (futebol, vôlei, basquete, tênis)'],
  ['esporte', 60, 'sa', 'Faça uma aula experimental de um esporte que você nunca praticou'],
  ['esporte', 45, 'sai', 'Ande de bicicleta por um caminho novo'],
  ['esporte', 40, 'sp', 'Faça uma caminhada ou corrida em um lugar diferente'],
  ['esporte', 60, 'ft', 'Jogue ping-pong, badminton ou frescobol'],
  ['esporte', 30, 'sdm', 'Alongue-se por 20 minutos seguindo um vídeo'],
  ['esporte', 60, 'af', 'Organize uma partida em um parque ou praça'],
  ['esporte', 120, 'sai', 'Assista a uma partida de um esporte que você não conhece e aprenda as regras'],
  ['esporte', 45, 'dg', 'Chame seu pai para uma caminhada ou uma partida de qualquer esporte'],
  // livros
  ['livros', 30, 's', 'Leia 30 páginas de um livro de um gênero que você não costuma ler'],
  ['livros', 30, 'sp', 'Leia um conto ou um capítulo em voz alta'],
  ['livros', 60, 's', 'Vá a uma livraria ou sebo e escolha um livro só pela capa'],
  ['livros', 30, 'sa', 'Indique um livro de que você gostou e explique por quê'],
  ['livros', 30, 's', 'Escute um audiobook por meia hora'],
  ['livros', 30, 'pi', 'Escolham um livro para ler juntos e leiam o primeiro capítulo'],
  ['livros', 40, 'sm', 'Releia um livro ou trecho que marcou você'],
  ['livros', 30, 's', 'Leia um livro de poesia e copie um verso de que gostou'],
  ['livros', 30, 'f', 'Leia uma história para uma criança'],
  ['livros', 30, 's', 'Leia um quadrinho ou mangá'],
  // cinema
  ['cinema', 120, 'sap', 'Vá ao cinema assistir a um filme que você escolheu sem ler a sinopse'],
  ['cinema', 120, 'sap', 'Assista a um filme em preto e branco'],
  ['cinema', 120, 'spi', 'Assista a um filme de outro país (francês, argentino, alemão, japonês, coreano)'],
  ['cinema', 120, 'sa', 'Assista a um filme brasileiro que você nunca viu'],
  ['cinema', 100, 'spf', 'Assista a uma animação'],
  ['cinema', 90, 's', 'Assista a um documentário'],
  ['cinema', 120, 'fp', 'Faça uma sessão de cinema em casa com pipoca'],
  ['cinema', 120, 'sa', 'Assista a um filme de terror ou suspense'],
  ['cinema', 120, 'sg', 'Assista a um filme clássico que todo mundo cita e você nunca viu'],
  ['cinema', 120, 'sp', 'Vá a um cineclube ou sessão com debate'],
  ['cinema', 120, 'g', 'Escolham um filme de infância e assistam juntos'],
  // música
  ['musica', 30, 's', 'Ouça um álbum inteiro de um artista que você não conhece'],
  ['musica', 60, 'sa', 'Vá a um show ou a um lugar com música ao vivo'],
  ['musica', 20, 'ap', 'Monte uma playlist para a outra pessoa'],
  ['musica', 30, 'sm', 'Ouça as músicas que marcaram sua adolescência'],
  ['musica', 30, 'sf', 'Aprenda a tocar uma música simples em qualquer instrumento'],
  ['musica', 30, 'ap', 'Cantem juntos, sem vergonha'],
  ['musica', 30, 's', 'Escute um gênero musical que você nunca ouviu'],
  ['musica', 30, 'dm', 'Peça para seu pai ou sua mãe uma música que marcou a vida deles'],
  // culinária
  ['culinaria', 90, 'pa', 'Cozinhem juntos uma receita que nenhum dos dois nunca fez'],
  ['culinaria', 60, 's', 'Faça uma receita nova, do zero'],
  ['culinaria', 90, 'a', 'Faça uma comida na casa de um amigo'],
  ['culinaria', 90, 'mdg', 'Cozinhe com sua mãe, seu pai ou um parente uma receita de família'],
  ['culinaria', 90, 'sap', 'Jante em um restaurante que você nunca foi'],
  ['culinaria', 60, 'ft', 'Faça um lanche coletivo, cada pessoa traz uma coisa'],
  ['culinaria', 60, 'a', 'Convide amigos para um churrasco ou jantar em casa'],
  ['culinaria', 45, 'sf', 'Prove uma fruta ou ingrediente que você nunca comeu'],
  ['culinaria', 60, 'pi', 'Façam um café da manhã especial'],
  // viagem
  ['viagem', 240, 'pa', 'Passe um fim de semana viajando de carro'],
  ['viagem', 180, 'sap', 'Faça um dia de turista na sua própria cidade'],
  ['viagem', 120, 'pga', 'Vá à beira-mar, ao rio ou a um mirante ver o pôr do sol com um lanche'],
  ['viagem', 120, 'sa', 'Visite um bairro ou uma cidade vizinha que você não conhece'],
  ['viagem', 60, 's', 'Pesquise e planeje uma viagem dos sonhos'],
  ['viagem', 120, 'gm', 'Visite o lugar onde um de seus parentes cresceu'],
  // arte
  ['arte', 120, 'sap', 'Vá a um museu ou a uma exposição'],
  ['arte', 90, 'sa', 'Faça uma aula de cerâmica, pintura ou desenho'],
  ['arte', 60, 'sa', 'Vá a um museu de fotografia ou tire fotos de um bairro novo'],
  ['arte', 120, 'sap', 'Vá ao teatro ou a uma apresentação de dança'],
  ['arte', 60, 'f', 'Criem algo com massinha, tinta ou blocos de montar'],
  ['arte', 30, 's', 'Desenhe ou escreva qualquer coisa por 20 minutos, sem se julgar'],
  ['arte', 90, 'pa', 'Visitem uma feira de artesanato ou um evento cultural'],
  ['arte', 30, 'g', 'Escreva uma carta de próprio punho para alguém'],
  // natureza
  ['natureza', 120, 'sai', 'Faça uma trilha curta ou visite um parque'],
  ['natureza', 60, 'sp', 'Vá a um planetário ou observe as estrelas'],
  ['natureza', 60, 'fg', 'Plante uma semente ou uma muda'],
  ['natureza', 90, 'a', 'Faça um piquenique em um parque'],
  ['natureza', 45, 'sm', 'Caminhe sem fones de ouvido e preste atenção nos sons'],
  ['natureza', 120, 'pg', 'Passe uma manhã na praia ou em uma cachoeira'],
  // jogos
  ['jogos', 60, 'apf', 'Joguem um jogo de tabuleiro ou de cartas'],
  ['jogos', 60, 'pa', 'Joguem um videogame juntos'],
  ['jogos', 60, 'ai', 'Chame amigos para jogar na sua casa'],
  ['jogos', 30, 'sm', 'Faça palavras cruzadas, sudoku ou um quebra-cabeça'],
  ['jogos', 60, 'ft', 'Faça um jogo de adivinhação ou de perguntas'],
  ['jogos', 90, 'ia', 'Monte um quebra-cabeça grande com alguém'],
  // bem-estar
  ['bemestar', 30, 's', 'Faça uma meditação guiada'],
  ['bemestar', 60, 'sp', 'Faça uma aula de yoga ou alongamento'],
  ['bemestar', 20, 's', 'Anote três coisas pelas quais você é grato hoje'],
  ['bemestar', 30, 's', 'Fique uma hora longe do celular'],
  ['bemestar', 60, 'sp', 'Tire um tempo só para descansar, sem culpa'],
  ['bemestar', 30, 'pa', 'Façam juntos uma caminhada sem celular'],
  ['bemestar', 20, 's', 'Escreva uma carta para você daqui a um ano'],
  ['bemestar', 15, 't', 'Faça uma pausa de 15 minutos longe da tela e respire'],
  // aprender
  ['aprender', 30, 's', 'Assista a uma aula ou palestra sobre um assunto novo'],
  ['aprender', 30, 'sa', 'Escute um podcast e conte para alguém o que aprendeu'],
  ['aprender', 20, 's', 'Aprenda dez palavras de outro idioma'],
  ['aprender', 60, 'sa', 'Faça um curso curto ou uma oficina presencial'],
  ['aprender', 30, 'pa', 'Escutem um podcast juntos e comentem'],
  ['aprender', 30, 'dm', 'Peça para um parente ensinar algo que ele sabe fazer'],
  ['aprender', 60, 'ft', 'Ensine a um colega algo que você sabe fazer bem'],
  // casa
  ['casa', 60, 's', 'Arrume e doe cinco coisas que você não usa mais'],
  ['casa', 60, 'pgf', 'Reorganizem juntos um cômodo da casa'],
  ['casa', 30, 's', 'Mude a posição de um móvel e veja como fica'],
  ['casa', 60, 'sp', 'Faça um dia de spa em casa'],
  // dança
  ['danca', 60, 'sa', 'Faça uma aula experimental de dança (forró, samba, zumba)'],
  ['danca', 20, 'sf', 'Coloque uma música e dance na sala'],
  ['danca', 90, 'pa', 'Vão a um baile, forró ou festa para dançar'],
  // geral: serve para qualquer um
  ['geral', 10, 'a', 'Ligue para um amigo com quem você não fala há um tempo'],
  ['geral', 10, 'm', 'Ligue para sua mãe só para conversar'],
  ['geral', 10, 'd', 'Ligue para seu pai só para conversar'],
  ['geral', 10, 'i', 'Mande uma mensagem ou ligue para seu irmão ou irmã'],
  ['geral', 15, 'p', 'Escreva um bilhete carinhoso e deixe onde a pessoa vai achar'],
  ['geral', 60, 'p', 'Planeje um encontro surpresa'],
  ['geral', 30, 'p', 'Tenham uma conversa de verdade, sem celular, sobre seus sonhos'],
  ['geral', 60, 'p', 'Troquem presentes: cada um compra algo pequeno para o outro'],
  ['geral', 20, 't', 'Elogie o trabalho de um colega por mensagem ou pessoalmente'],
  ['geral', 30, 't', 'Convide um colega para um café e converse sobre outra coisa que não trabalho'],
  ['geral', 15, 't', 'Organize sua mesa e sua lista de tarefas da semana'],
  ['geral', 60, 'g', 'Marquem um almoço ou jantar com a família'],
  ['geral', 45, 'f', 'Passe uma hora com uma criança fazendo o que ela escolher'],
  ['geral', 20, 'a', 'Mande uma mensagem de apoio a um amigo que está passando por um momento difícil'],
  ['geral', 30, 's', 'Faça uma coisa que você sempre adia'],
  ['geral', 60, 's', 'Faça algo novo que você nunca fez'],
  ['geral', 30, 'sa', 'Vá a um lugar que você sempre passa na frente e nunca entrou'],
  ['geral', 30, 'agm', 'Escreva o nome de alguém que fez diferença na sua vida e agradeça'],
  // mais para pai e trabalho
  ['esporte', 60, 'd', 'Jogue uma partida de futebol, sinuca ou truco com seu pai'],
  ['culinaria', 90, 'd', 'Faça um churrasco ou uma receita com seu pai'],
  ['aprender', 30, 'd', 'Peça ao seu pai para contar uma história da juventude dele'],
  ['viagem', 120, 'd', 'Leve seu pai para passear em um lugar que ele gosta'],
  ['cinema', 120, 'd', 'Assista a um filme ou jogo com seu pai'],
  ['musica', 30, 'd', 'Mostre uma música nova para seu pai e peça uma dele'],
  ['casa', 60, 'd', 'Ajude seu pai em um conserto ou projeto da casa'],
  ['geral', 15, 'd', 'Mande uma foto antiga para seu pai e relembrem juntos'],
  ['bemestar', 30, 't', 'Faça uma caminhada curta no intervalo do trabalho'],
  ['aprender', 30, 't', 'Aprenda um atalho ou ferramenta que facilite seu trabalho'],
  ['aprender', 30, 't', 'Peça feedback a alguém de confiança no trabalho'],
  ['culinaria', 30, 't', 'Leve um lanche para dividir com a equipe'],
  ['jogos', 20, 't', 'Proponha um joguinho ou desafio rápido para a equipe'],
  ['bemestar', 15, 't', 'Alongue-se na cadeira e beba água'],
  ['livros', 30, 't', 'Leia um artigo ou capítulo sobre sua área e compartilhe com um colega'],
  ['geral', 20, 't', 'Agradeça por escrito alguém do trabalho que ajudou você'],
];

export const pointsOfMinutes = (minutes) => (minutes >= 90 ? 30 : minutes >= 30 ? 20 : 10);

let nextId = 1;
export const ACTIVITIES = BANK.map(([theme, minutes, who, title]) => ({
  id: nextId++,
  theme,
  minutes,
  contexts: [...who].map((letter) => C[letter]),
  title,
  points: pointsOfMinutes(minutes),
}));

/** Busca por id. Atividades aprovadas pela curadoria entram aqui também (ver suggestions.js). */
export const BY_ID = new Map(ACTIVITIES.map((a) => [a.id, a]));
