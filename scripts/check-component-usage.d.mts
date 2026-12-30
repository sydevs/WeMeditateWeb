// The script is plain node, which `tsc` reads no types from: these are for its spec.

type Finding = {
  component: string
  where: string
  prop?: string
  values?: string[]
  path?: string
}

export type Findings = {
  unusedProps: Finding[]
  unusedValues: Finding[]
  seams: Finding[]
  noCaller: Finding[]
  oneCaller: Finding[]
  staleAllowed: string[]
}

export const ALLOWED: Record<string, string>

export function isSkippedProp(name: string): boolean
export function isSeam(name: string): boolean
export function isCaller(path: string): boolean

export function analyze(
  root: string,
  options?: { allowed?: Record<string, string> },
): { components: number; propsRead: number; findings: Findings }

export function formatFindings(findings: Findings): string[]
