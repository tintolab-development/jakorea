/** POST /api/public/analytics/sessions */
export type VisitorSessionResponse = {
  counted?: boolean
  ttlSeconds?: number
  confirmationRequired?: boolean
}
