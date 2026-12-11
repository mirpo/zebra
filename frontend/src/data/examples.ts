import patients from "../../../demo/patients.json"

const LEAD = ["child 12y", "child 2y", "child 3y", "senior 61y"]
const isLead = (p: { who: string }) => LEAD.includes(p.who)
export const EXAMPLES = [...patients.filter(isLead), ...patients.filter((p) => !isLead(p))].map((p) => ({
  label: p.label,
  text: p.story,
}))
