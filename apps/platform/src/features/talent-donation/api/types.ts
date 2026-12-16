export type PublicTalentBanner = {
  mainText?: string
  subText?: string
  imageUrl?: string | null
  imageAssetId?: number | null
}

export type PublicTalentHowItem = {
  id?: number
  title?: string
  description?: string
}

export type PublicTalentInterview = {
  id?: string
  mainText?: string
  subText?: string
  buttonLabel?: string
  linkedStoryId?: string | number | null
  thumbnailUrl?: string | null
}

export type PublicTalentIntroResponse = {
  banner?: PublicTalentBanner
  howItems?: PublicTalentHowItem[]
  interviews?: PublicTalentInterview[]
}

export type UploadedTalentAttachment = {
  assetId: number
  uploadToken: string
}

export type TalentAttachmentRequestFields = {
  attachmentAssetId?: number
  attachmentUploadToken?: string
  attachmentAssetIds?: number[]
  attachmentUploadTokens?: string[]
}

export type PublicTalentApplicationCreateRequest = {
  name: string
  birthDate: string
  gender: 'male' | 'female'
  phone: string
  email: string
  affiliation: string
  sido: string
  sigungu: string
  periodStart: string
  periodEnd: string
  bio: string
  talentIntro: string
  motivation: string
  jaParticipation: 'yes' | 'no'
  privacyAgreed: true
  attachmentAssetId?: number
  attachmentUploadToken?: string
  attachmentAssetIds?: number[]
  attachmentUploadTokens?: string[]
}

export type PublicTalentApplicationCreateResponse = {
  id?: number
  status?: string
}