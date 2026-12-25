import data from './photos.json'

export type Photo = { src: string; focus?: string; title: string; author: string; license: string; licenseUrl?: string; page: string }
/** One photo per dish, each checked by eye to show that dish. Sources are listed on the credits page. */
export const PHOTOS = data as Record<string, Photo>
