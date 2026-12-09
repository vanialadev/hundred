import { ACTIVITIES } from './activities.js';

export const TRAIL_DAYS = 7;
export const TRAIL_BONUS = 50;

/** Pacotes de 7 dias. Cada um filtra o sorteio por assunto ou por com quem se faz. */
export const TRAILS = [
  { id: 'bemestar', emoji: '🧘', name: 'Semana de bem-estar', about: 'Sete dias para cuidar do corpo e da cabeça.', themes: ['bemestar'] },
  { id: 'familia', emoji: '👨‍👩‍👧', name: 'Semana em família', about: 'Atividades para fazer com pais, irmãos, filhos e a família toda.', contexts: ['family', 'mother', 'father', 'sibling', 'kids'] },
  { id: 'esporte', emoji: '🏃', name: 'Semana em movimento', about: 'Esporte e movimento todos os dias.', themes: ['esporte'] },
  { id: 'livros', emoji: '📚', name: 'Semana de leitura', about: 'Uma semana com a cabeça nos livros.', themes: ['livros'] },
  { id: 'cinema', emoji: '🎬', name: 'Semana de cinema', about: 'Filmes, séries e conversa sobre eles.', themes: ['cinema'] },
  { id: 'culinaria', emoji: '🍳', name: 'Semana na cozinha', about: 'Receitas novas, uma por dia.', themes: ['culinaria'] },
  { id: 'amigos', emoji: '🍻', name: 'Semana com amigos', about: 'Sete dias para reencontrar e fazer coisas com amigos.', contexts: ['friends'] },
  { id: 'aprender', emoji: '💡', name: 'Semana de aprender', about: 'Uma coisa nova para aprender por dia.', themes: ['aprender'] },
];

export const TRAIL_BY_ID = new Map(TRAILS.map((t) => [t.id, t]));

/** Atividades da trilha. Dá preferência ao que combina com as escolhas da pessoa; se sobrar pouco, usa todas da trilha. */
export function trailPool(trail, prefs, activities = ACTIVITIES) {
  const all = activities.filter((a) => (trail.themes ? trail.themes.includes(a.theme) : a.contexts.some((c) => trail.contexts.includes(c))));
  const mine = all.filter((a) => a.contexts.some((c) => prefs.contexts.includes(c)));
  return mine.length >= 3 ? mine : all;
}
