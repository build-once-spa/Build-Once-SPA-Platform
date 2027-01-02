import type { DnaBase, MutationPresetSpec } from '#bio/shared/types';

/** Clean-room 24-base (8-codon) synthetic coding sequence: Met-Gly-Tyr-Leu-Lys-Asp-Phe-STOP. */
export const DEFAULT_REFERENCE_DNA = 'ATGGGCTACCTGAAGGACTTCTAA';

/** Curated 1-click point-mutation presets demonstrating Silent, Missense, and Nonsense outcomes. */
export const MUTATION_PRESETS: ReadonlyArray<MutationPresetSpec> = Object.freeze([
  {
    id: 'silent',
    label: 'Silent (C6→T: Tyr→Tyr)',
    baseIndex: 8,
    nextBase: 'T',
    expectedKind: 'silent',
  },
  {
    id: 'missense',
    label: 'Missense (G4→A: Gly→Asp)',
    baseIndex: 4,
    nextBase: 'A',
    expectedKind: 'missense',
  },
  {
    id: 'nonsense',
    label: 'Nonsense (C9→A: Tyr→STOP)',
    baseIndex: 8,
    nextBase: 'A',
    expectedKind: 'nonsense',
  },
  {
    id: 'reset',
    label: 'Reset Wild-Type',
    baseIndex: 8,
    nextBase: 'C',
    expectedKind: 'none',
  },
]);

/** Complete 64-codon Standard Genetic Code table mapping RNA triplets to amino acid codes and names. */
export const CODON_TABLE: Readonly<Record<string, { readonly code: string; readonly name: string }>> = Object.freeze({
  UUU: { code: 'Phe', name: 'Phenylalanine' }, UUC: { code: 'Phe', name: 'Phenylalanine' },
  UUA: { code: 'Leu', name: 'Leucine' }, UUG: { code: 'Leu', name: 'Leucine' },
  CUU: { code: 'Leu', name: 'Leucine' }, CUC: { code: 'Leu', name: 'Leucine' },
  CUA: { code: 'Leu', name: 'Leucine' }, CUG: { code: 'Leu', name: 'Leucine' },
  AUU: { code: 'Ile', name: 'Isoleucine' }, AUC: { code: 'Ile', name: 'Isoleucine' },
  AUA: { code: 'Ile', name: 'Isoleucine' }, AUG: { code: 'Met', name: 'Methionine (Start)' },
  GUU: { code: 'Val', name: 'Valine' }, GUC: { code: 'Val', name: 'Valine' },
  GUA: { code: 'Val', name: 'Valine' }, GUG: { code: 'Val', name: 'Valine' },
  UCU: { code: 'Ser', name: 'Serine' }, UCC: { code: 'Ser', name: 'Serine' },
  UCA: { code: 'Ser', name: 'Serine' }, UCG: { code: 'Ser', name: 'Serine' },
  CCU: { code: 'Pro', name: 'Proline' }, CCC: { code: 'Pro', name: 'Proline' },
  CCA: { code: 'Pro', name: 'Proline' }, CCG: { code: 'Pro', name: 'Proline' },
  ACU: { code: 'Thr', name: 'Threonine' }, ACC: { code: 'Thr', name: 'Threonine' },
  ACA: { code: 'Thr', name: 'Threonine' }, ACG: { code: 'Thr', name: 'Threonine' },
  GCU: { code: 'Ala', name: 'Alanine' }, GCC: { code: 'Ala', name: 'Alanine' },
  GCA: { code: 'Ala', name: 'Alanine' }, GCG: { code: 'Ala', name: 'Alanine' },
  UAU: { code: 'Tyr', name: 'Tyrosine' }, UAC: { code: 'Tyr', name: 'Tyrosine' },
  UAA: { code: 'STOP', name: 'Ochre Stop' }, UAG: { code: 'STOP', name: 'Amber Stop' },
  CAU: { code: 'His', name: 'Histidine' }, CAC: { code: 'His', name: 'Histidine' },
  CAA: { code: 'Gln', name: 'Glutamine' }, CAG: { code: 'Gln', name: 'Glutamine' },
  AAU: { code: 'Asn', name: 'Asparagine' }, AAC: { code: 'Asn', name: 'Asparagine' },
  AAA: { code: 'Lys', name: 'Lysine' }, AAG: { code: 'Lys', name: 'Lysine' },
  GAU: { code: 'Asp', name: 'Aspartate' }, GAC: { code: 'Asp', name: 'Aspartate' },
  GAA: { code: 'Glu', name: 'Glutamate' }, GAG: { code: 'Glu', name: 'Glutamate' },
  UGU: { code: 'Cys', name: 'Cysteine' }, UGC: { code: 'Cys', name: 'Cysteine' },
  UGA: { code: 'STOP', name: 'Opal Stop' }, UGG: { code: 'Trp', name: 'Tryptophan' },
  CGU: { code: 'Arg', name: 'Arginine' }, CGC: { code: 'Arg', name: 'Arginine' },
  CGA: { code: 'Arg', name: 'Arginine' }, CGG: { code: 'Arg', name: 'Arginine' },
  AGU: { code: 'Ser', name: 'Serine' }, AGC: { code: 'Ser', name: 'Serine' },
  AGA: { code: 'Arg', name: 'Arginine' }, AGG: { code: 'Arg', name: 'Arginine' },
  GGU: { code: 'Gly', name: 'Glycine' }, GGC: { code: 'Gly', name: 'Glycine' },
  GGA: { code: 'Gly', name: 'Glycine' }, GGG: { code: 'Gly', name: 'Glycine' },
});

/** Coerces a character token into a canonical DNA base letter, defaulting to `'A'`. */
export const normalizeDnaBase = (ch: string | undefined): DnaBase => {
  if (ch === 'C' || ch === 'G' || ch === 'T') return ch;
  return 'A';
};
