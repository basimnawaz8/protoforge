/**
 * Types shared by the Stitch backend proxy and the browser.
 *
 * Shapes follow the official Stitch MCP tool schemas and the response types
 * published in @google/stitch-sdk (types.generated.d.ts). Fields we do not
 * rely on are left out; unknown fields are passed through untouched.
 */

export type StitchDeviceType = 'MOBILE' | 'DESKTOP' | 'TABLET' | 'AGNOSTIC'
export type StitchModelId = 'GEMINI_3_8_FLASH' | 'GEMINI_3_5_FLASH_LITE'
export type StitchCreativeRange = 'REFINE' | 'EXPLORE' | 'REIMAGINE'
export type StitchVariantAspect = 'LAYOUT' | 'COLOR_SCHEME' | 'IMAGES' | 'TEXT_FONT' | 'TEXT_CONTENT'

export const STITCH_DEVICE_TYPES: StitchDeviceType[] = ['DESKTOP', 'TABLET', 'MOBILE', 'AGNOSTIC']
export const STITCH_MODELS: { id: StitchModelId; label: string }[] = [
  { id: 'GEMINI_3_8_FLASH', label: 'Gemini 3.8 Flash (quality)' },
  { id: 'GEMINI_3_5_FLASH_LITE', label: 'Gemini 3.5 Flash-Lite (faster)' },
]
export const STITCH_ASPECTS: { id: StitchVariantAspect; label: string }[] = [
  { id: 'LAYOUT', label: 'Layout' },
  { id: 'COLOR_SCHEME', label: 'Colour scheme' },
  { id: 'IMAGES', label: 'Images' },
  { id: 'TEXT_FONT', label: 'Fonts' },
  { id: 'TEXT_CONTENT', label: 'Text content' },
]

export interface StitchFileRef {
  name?: string
  downloadUrl?: string
  mimeType?: string
}

/** Design theme as returned by Stitch (enum values like "DM_SANS", "ROUND_EIGHT"). */
export interface StitchDesignTheme {
  colorMode?: string
  font?: string
  roundness?: string
  customColor?: string
  headlineFont?: string
  bodyFont?: string
  labelFont?: string
  namedColors?: Record<string, string>
  colorVariant?: string
  overridePrimaryColor?: string
  overrideSecondaryColor?: string
  overrideTertiaryColor?: string
  overrideNeutralColor?: string
  designMd?: string
  spacing?: Record<string, string>
  typography?: Record<string, { fontFamily?: string; fontSize?: string; fontWeight?: string; lineHeight?: string; letterSpacing?: string }>
  [key: string]: unknown
}

export interface StitchScreenInstance {
  id?: string
  sourceScreen?: string
  sourceAsset?: string
  label?: string
  type?: string
  x?: number
  y?: number
  width?: number
  height?: number
  hidden?: boolean
}

export interface StitchProject {
  name: string // projects/{id}
  title?: string
  visibility?: string
  createTime?: string
  updateTime?: string
  deviceType?: string
  projectType?: string
  designTheme?: StitchDesignTheme
  screenInstances?: StitchScreenInstance[]
  thumbnailScreenshot?: StitchFileRef
}

export interface StitchScreen {
  name: string // projects/{project}/screens/{screen}
  id?: string
  title?: string
  prompt?: string
  deviceType?: string
  screenType?: string
  width?: string
  height?: string
  htmlCode?: StitchFileRef
  screenshot?: StitchFileRef
  screenMetadata?: { status?: string; statusMessage?: string; summary?: string; suggestions?: { label?: string; prompt?: string }[] }
}

/** A downloaded screen: HTML source plus optional screenshot. */
export interface StitchScreenBundle {
  projectId: string
  screenId: string
  screenName: string
  title?: string
  deviceType?: string
  html: string
  /** SHA-256 of `html`, used for conflict detection on sync-back. */
  htmlHash: string
  screenshotDataUrl?: string
  htmlFileName?: string
  screenshotFileName?: string
  designTheme?: StitchDesignTheme
}

/** Text, suggestions and the design system Stitch returned with a generation. */
export interface StitchOutputExtras {
  text: string[]
  suggestions: string[]
  designSystemAsset?: string
}

export interface StitchDesignSystemAsset {
  name: string // assets/{id}
  version?: string
  designSystem?: { displayName?: string; theme?: StitchDesignTheme; styleGuidelines?: string; designTokens?: string }
}

/** Result of a long Stitch operation: either finished screens or "still running". */
export interface StitchOperationResult {
  projectId: string
  bundles: StitchScreenBundle[]
  /** True when the call timed out on our side; poll with `pollScreens`. */
  pending?: boolean
  knownScreenIds?: string[]
  expected?: number
  extras?: StitchOutputExtras
}
