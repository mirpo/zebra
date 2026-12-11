export const draftKey = (caseId: string) => `zebra:draft:${caseId}`

export function loadDraft(caseId: string) {
  try {
    return localStorage.getItem(draftKey(caseId))
  } catch {
    return null
  }
}

export function saveDraft(caseId: string, note: string | null) {
  try {
    if (note === null) {
      localStorage.removeItem(draftKey(caseId))
    } else {
      localStorage.setItem(draftKey(caseId), note)
    }
  } catch {}
}
