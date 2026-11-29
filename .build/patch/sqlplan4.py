import pathlib

p = pathlib.Path('/home/user/supabase/functions/assistant-sql/index.ts')
s = p.read_text(encoding='utf-8')

old = """/** Një rrënjë e kyçit është "e mbuluar" kur pyetja e përmban atë: fjalë-për-fjalë
    (2 pikë) ose si parashtesë e njëra-tjetrës (1 pikë). Leja e parashtesës duhet,
    sepse fleksioni dhe njohja e zërit japin forma të ndryshme për të njëjtën fjalë
    («arkë»/«arka»/«arkat», «xeha»/«xehja»); kurse të gjitha rrënjët e kyçit duhet
    të gjenden — kjo është ajo që ndalon hamendësimin. */
function coverPts(qs: string[], k: string): number {
  if (qs.indexOf(k) >= 0) return 2;
  return qs.some((w) => w.length > 1 && (w.indexOf(k) === 0 || k.indexOf(w) === 0)) ? 1 : 0;
}"""

new = """/** Një rrënjë e kyçit është "e mbuluar" kur pyetja e përmban atë: fjalë-për-fjalë
    (2 pikë) ose kur fjalja e pyetjes është një formë e zgjeruar e saj (1 pikë).
    Drejtimi është i njëanshëm — fjalja e pyetjes mbin rrënjën, jo anasjelltas —
    sepse në të kundërt «kush» e mbyllte «kushton» (dhe pyetja për çmimet e
    rritura binte te lista e çmimeve). Leja e zgjerimit duhet: fleksioni dhe
    njohja e zërit japin forma të ndryshme («arkë»/«arka»/«arkat»). */
function coverPts(qs: string[], k: string): number {
  if (qs.indexOf(k) >= 0) return 2;
  const min = k.length < 4 ? 3 : 4;
  return qs.some((w) => w.length >= min && w.indexOf(k) === 0) ? 1 : 0;
}"""

assert s.count(old) == 1, 'anchor coverPts'
s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('✓ patch 4 (drejtim i njëanshëm) · ' + str(len(s)) + ' bait')
