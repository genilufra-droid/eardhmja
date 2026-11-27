// Deklarata minimale për mjedisin Deno, që `tsc --noResolve --lib es2022,dom`
// (pa Deno të instaluar) të kontrollojë sintaksën dhe tipet lokale.
// Në runtime përdoret Deno real i Supabase Edge Runtime.
interface DenoEnv {
  get(k: string): string | undefined;
  set(k: string, v: string): void;
}
declare const Deno: {
  env: DenoEnv;
  serve(handler: (req: Request) => Response | Promise<Response>, opts?: { port?: number }): void;
};
