import { gardenTheme } from './garden/definition'
import { minimalTheme } from './minimal/definition'
import { nightTheme } from './night/definition'
import { royalTheme } from './royal/definition'
import type { ThemeDefinition, ThemeSlug } from './types'

const themes: Record<string, ThemeDefinition> = {
  [royalTheme.slug]: royalTheme,
  [nightTheme.slug]: nightTheme,
  [gardenTheme.slug]: gardenTheme,
  [minimalTheme.slug]: minimalTheme,
}

export function listThemes(): ThemeDefinition[] {
  return Object.values(themes)
}

export function getTheme(slug?: string | null): ThemeDefinition {
  if (slug && themes[slug]) return themes[slug]
  return royalTheme
}

export function isThemeSlug(value: string): value is ThemeSlug {
  return Boolean(themes[value])
}

export { royalTheme, nightTheme, gardenTheme, minimalTheme }
export type { ThemeDefinition, ThemeSlug } from './types'
