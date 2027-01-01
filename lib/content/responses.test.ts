import { describe, it, expect } from 'vitest'
import {
  lectureFeedCardSchema,
  meditationSongSchema,
  relatedLectureCardSchema,
  relatedMeditationCardSchema,
} from './responses'

describe('meditationSongSchema', () => {
  it('keeps a playable track, and drops the keys the player does not read', () => {
    expect(
      meditationSongSchema.parse({ id: 4, title: 'Raga', url: 'https://cdn/a.mp3', duration: 212 }),
    ).toEqual({ id: 4, title: 'Raga', url: 'https://cdn/a.mp3' })
  })

  it('keeps a track SahajCloud has no title for', () => {
    expect(meditationSongSchema.parse({ id: 4, title: null, url: 'https://cdn/a.mp3' })).toEqual({
      id: 4,
      title: '',
      url: 'https://cdn/a.mp3',
    })
  })

  it('refuses a track with no playable url', () => {
    expect(meditationSongSchema.safeParse({ id: 4, title: 'Raga', url: '' }).success).toBe(false)
    expect(meditationSongSchema.safeParse({ id: 4, title: 'Raga' }).success).toBe(false)
  })
})

describe('relatedMeditationCardSchema', () => {
  const card = {
    id: 141,
    title: 'Meditation for Vishuddhi',
    thumbnailUrl: 'https://imagedelivery.net/acct/abc/public',
    durationMinutes: 19,
  }

  it('keeps the whole minutes a card shows, and drops what no card reads', () => {
    expect(
      relatedMeditationCardSchema.parse({
        ...card,
        label: 'morning-med-141',
        narratorName: 'Sidd',
      }),
    ).toEqual({
      id: 141,
      title: card.title,
      thumbnailUrl: card.thumbnailUrl,
      durationMinutes: 19,
    })
  })

  it('keeps a card whose length did not arrive', () => {
    expect(
      relatedMeditationCardSchema.parse({ ...card, durationMinutes: null }).durationMinutes,
    ).toBe(0)
  })

  it.each(['title', 'thumbnailUrl'] as const)(
    'refuses a card with no %s, which would render a link nothing announces',
    (field) => {
      expect(relatedMeditationCardSchema.safeParse({ ...card, [field]: '' }).success).toBe(false)
    },
  )
})

describe('relatedLectureCardSchema', () => {
  const card = {
    id: 150,
    title: 'Truth Has to Be Experienced',
    thumbnailUrl: 'https://img.youtube.com/vi/abc/mqdefault.jpg',
    duration: 952,
  }

  it('rounds the playable seconds to the whole minutes a card shows', () => {
    expect(relatedLectureCardSchema.parse({ ...card, hlsUrl: 'https://cdn/v.m3u8' })).toEqual({
      id: 150,
      title: card.title,
      thumbnailUrl: card.thumbnailUrl,
      durationMinutes: 16,
    })
  })

  it('keeps a card whose length did not arrive', () => {
    expect(relatedLectureCardSchema.parse({ ...card, duration: null }).durationMinutes).toBe(0)
  })

  it.each(['title', 'thumbnailUrl'] as const)('refuses a card with no %s', (field) => {
    expect(relatedLectureCardSchema.safeParse({ ...card, [field]: '' }).success).toBe(false)
  })
})

describe('lectureFeedCardSchema', () => {
  const row = {
    id: 7,
    title: 'Lecture',
    thumbnailUrl: 'https://img/mq.jpg',
    userChoices: [{ id: 3, title: 'Calm' }],
  }

  it('keeps the card fields and the facets, and drops the rest of the projection', () => {
    expect(lectureFeedCardSchema.parse({ ...row, metadata: { hlsUrl: 'https://cdn/v' } })).toEqual(
      row,
    )
  })

  it('keeps a row with no poster or no choices', () => {
    expect(lectureFeedCardSchema.parse({ id: 7, title: 'Lecture' })).toEqual({
      id: 7,
      title: 'Lecture',
      thumbnailUrl: '',
      userChoices: [],
    })
  })

  it('drops a choice it cannot read, keeping the others', () => {
    const userChoices = [7, { id: 3, title: 'Calm' }, { id: 4, title: null }]

    expect(lectureFeedCardSchema.parse({ ...row, userChoices }).userChoices).toEqual([
      { id: 3, title: 'Calm' },
      { id: 4, title: null },
    ])
  })

  it('refuses a row with no title, which would render a link with no words', () => {
    expect(lectureFeedCardSchema.safeParse({ ...row, title: '' }).success).toBe(false)
  })
})
