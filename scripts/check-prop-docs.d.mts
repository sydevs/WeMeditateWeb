// The script is plain node, which `tsc` reads no types from: these are for its spec.

type Declared = { declarations?: { fileName: string }[] }

type Prop = Declared & { description?: string; type?: { value?: { value: string }[] } }

type Components = Record<
  string,
  { name: string; description?: string; reactComponentMeta?: { props?: Record<string, Prop> } }
>

export function needsDescription(name: string): boolean
export function isOurs(prop: Declared): boolean

export function findGaps(
  components: Components,
): { component: string; missing: string[]; undescribed: boolean }[]

export function findLookGaps(components: Components): string[]

export function findStoryGaps(
  entries: { type: string; title: string; exportName?: string }[],
): string[]
