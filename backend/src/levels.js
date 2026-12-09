/** Níveis por pontos. Os nomes e os limites ficam só aqui; o app recebe tudo pronto. */
export const LEVELS = [
  { name: 'Novato', at: 0 },
  { name: 'Constante', at: 150 },
  { name: 'Imparável', at: 600 },
  { name: 'Lenda', at: 1500 },
];

export function levelOf(points) {
  let index = 0;
  LEVELS.forEach((level, i) => {
    if (points >= level.at) index = i;
  });
  const next = LEVELS[index + 1];
  return { name: LEVELS[index].name, index, nextAt: next ? next.at : null, nextName: next ? next.name : null };
}
