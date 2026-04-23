export type Limiter = <T>(fn: () => Promise<T>) => Promise<T>;

export function pLimit(max: number): Limiter {
  let active = 0;
  const queue: Array<() => void> = [];

  const next = () => {
    if (active >= max) return;
    const runner = queue.shift();
    if (runner) runner();
  };

  return <T>(fn: () => Promise<T>): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        active++;
        fn().then(
          (value) => {
            active--;
            resolve(value);
            next();
          },
          (err) => {
            active--;
            reject(err);
            next();
          }
        );
      };
      if (active < max) run();
      else queue.push(run);
    });
  };
}
