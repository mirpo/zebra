import type { Candidate, Extracted, Match, PathData, Question, Term } from "../api/types"

export const NOTE =
  "My 12-year-old son is very tall and thin, his fingers are really long, and the eye doctor says the lens in his eye has moved."

export const PRESENT: Term[] = [
  { id: "HP:0000098", name: "Tall stature", quotes: [{ text: "My 12-year-old son is very tall", start: 0, end: 31 }] },
  { id: "HP:0001533", name: "Slender build", quotes: [{ text: "and thin", start: 32, end: 40 }] },
  { id: "HP:0001166", name: "Arachnodactyly", quotes: [{ text: "his fingers are really long", start: 42, end: 69 }] },
  {
    id: "HP:0001083",
    name: "Ectopia lentis",
    quotes: [{ text: "the eye doctor says the lens in his eye has moved", start: 75, end: 124 }],
  },
]

const named = (...names: string[]): Match[] => names.map((name) => ({ name }))

export const MATCHES: Match[] = [
  { name: "Tall stature" },
  { name: "Arachnodactyly" },
  { name: "Lens subluxation", via: "Ectopia lentis" },
]

export const CANDIDATES: Candidate[] = [
  {
    id: "OMIM:154700",
    name: "Marfan syndrome",
    score: 16.6,
    matched: MATCHES,
    hallmarks: ["Aortic root aneurysm", "Pectus excavatum", "Scoliosis"],
    genes: ["FBN1"],
  },
  {
    id: "OMIM:609008",
    name: "Marfanoid habitus with situs inversus",
    score: 17.8,
    matched: named("Tall stature", "Slender build", "Arachnodactyly"),
    hallmarks: ["Situs inversus totalis"],
    genes: [],
  },
  {
    id: "OMIM:236200",
    name: "Homocystinuria, B6-responsive and nonresponsive types",
    score: 17.8,
    matched: named("Tall stature", "Arachnodactyly", "Ectopia lentis"),
    hallmarks: ["Intellectual disability", "Thromboembolism"],
    genes: ["CBS"],
  },
  {
    id: "OMIM:616914",
    name: "Marfan lipodystrophy syndrome",
    score: 16.6,
    matched: named("Tall stature", "Arachnodactyly"),
    hallmarks: ["Lipodystrophy"],
    genes: ["FBN1"],
  },
  {
    id: "OMIM:129600",
    name: "Ectopia lentis, familial",
    score: 16.6,
    matched: named("Ectopia lentis"),
    hallmarks: ["Myopia"],
    genes: ["FBN1"],
  },
  {
    id: "OMIM:121050",
    name: "Contractural arachnodactyly, congenital",
    score: 16.6,
    matched: named("Tall stature", "Arachnodactyly"),
    hallmarks: ["Congenital finger flexion contractures", "Elbow flexion contracture"],
    genes: ["FBN2"],
  },
  {
    id: "OMIM:617600",
    name: "Intellectual developmental disorder, autosomal dominant 45",
    score: 13.1,
    matched: named("Tall stature", "Slender build", "Arachnodactyly"),
    hallmarks: ["Motor delay", "Intellectual disability", "Poor speech"],
    genes: ["CIC"],
  },
  {
    id: "OMIM:621304",
    name: "Developmental and epileptic encephalopathy 119",
    score: 13.1,
    matched: named("Tall stature", "Slender build", "Arachnodactyly"),
    hallmarks: ["Abnormal social development", "Anteverted nares"],
    genes: ["RNU2-2"],
  },
  {
    id: "OMIM:254090",
    name: "Ullrich congenital muscular dystrophy 1",
    score: 11.6,
    matched: named("Tall stature", "Slender build"),
    hallmarks: ["Joint hypermobility", "Spinal rigidity", "Scoliosis"],
    genes: ["COL6A1"],
  },
  {
    id: "OMIM:300967",
    name: "Intellectual developmental disorder, X-linked syndromic 34",
    score: 11.6,
    matched: named("Tall stature", "Slender build"),
    hallmarks: ["Ataxia", "Atrial septal defect", "Autism"],
    genes: ["NONO"],
  },
]

export const QUESTIONS: Question[] = [
  { id: "HP:0002751", name: "Kyphoscoliosis", carriers: 5 },
  { id: "HP:0001763", name: "Pes planus", carriers: 5 },
  { id: "HP:0001382", name: "Joint hypermobility", carriers: 4 },
  { id: "HP:0000768", name: "Pectus carinatum", carriers: 4 },
  { id: "HP:0002616", name: "Aortic root aneurysm", carriers: 3 },
]

export const GRAPH_TOP10 = CANDIDATES.toSorted((a, b) => b.score - a.score || a.id.localeCompare(b.id))

export const AI_ORDER: string[] = [
  "OMIM:609008",
  "OMIM:154700",
  "OMIM:236200",
  "OMIM:616914",
  "OMIM:129600",
  "OMIM:121050",
  "OMIM:617600",
  "OMIM:621304",
  "OMIM:254090",
  "OMIM:300967",
]

export const EXTRACTED: Extracted = { present: PRESENT, absent: [], genes: [], unmapped: [], valid: true, seconds: 8.4 }

export const MARFAN_PATH: PathData = {
  rows: [
    { finding: "Tall stature", via: [] },
    { finding: "Long fingers", via: [{ name: "Arachnodactyly", edge: "down" }] },
    { finding: "Lens subluxation", via: [{ name: "Ectopia lentis", edge: "up" }] },
  ],
  unmatched: ["Slender build"],
}
