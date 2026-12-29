/** Jardim dos Sons: onde nasce cada flor. O desenho depende só da ordem em que as pedras foram tocadas. */
export const BEDS = 24;
export const KINDS = 4;

export interface Flower {
  /** Lugar no canteiro, de 0 a BEDS - 1, da esquerda para a direita. */
  bed: number;
  kind: number;
  /** Muda quando nasce outra flor no mesmo lugar. */
  born: number;
}

/** Cada pedra planta na frente dela. Com o canteiro cheio, uma flor diferente nasce no lugar da mais antiga. */
export function plant(presses: readonly number[], stones: number): Flower[] {
  const room = BEDS / stones;
  const planted = Array<number>(stones).fill(0);
  const beds = new Map<number, Flower>();
  presses.forEach((stone, born) => {
    const n = planted[stone]!++;
    // De 5 em 5, para as flores se espalharem em vez de fazerem fila.
    const bed = stone * room + ((n * 5 + 2) % room);
    beds.set(bed, { bed, born, kind: (stone + Math.floor(n / room)) % KINDS });
  });
  return [...beds.values()].sort((a, b) => a.bed - b.bed);
}
