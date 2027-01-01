# Which component

Pick a component by what it does, never by how it looks. Each look is available on the right one:
a `Link` can look like a button, and a `Button` can look like a link.

## Going somewhere, doing something

| The job | Use | Not |
| --- | --- | --- |
| Go to a page, a site, a phone number | `Link` (`external` for a new tab) | `Button`, a bare `<a>` |
| A page's main action | `floating` with `size="lg"`, on a `Button` or, when it leads to a page, a `Link` | `solid`, which is for a form's Submit |
| The quieter action beside it | `link`, on either | A second `floating` |
| Do something on this page | `Button` | `Link` with an `onClick` |
| An action shown only as an icon, with a hint | `Button` with `iconOnly` | A tooltip of your own |
| Jump past the site chrome to the content | `SkipLink`, once per layout | A `Link` to `#main` |
| Offer a snippet that embeds this page elsewhere | `EmbedButton` | A `Popover` of your own |

## Asking for an answer

Every input sits in an `InputField`, which gives it its label and error.

| The job | Use | Not |
| --- | --- | --- |
| A line of text | `Input` | |
| Several lines of text | `Textarea` | |
| One of a list of choices | `Select` | A `Popover` of buttons |
| Yes or no, sent with a form | `Checkbox` | |
| A form an editor authored in SahajCloud | `FormBuilder` | Fields of your own |

## Showing content

| The job | Use | Not |
| --- | --- | --- |
| A picture | `Image` | A bare `<img>` |
| An editor's rich text | `RichText` | Rendering Lexical nodes yourself |
| The headings of a long page, as links | `TableOfContents` | A list of `Link`s |
| Cards for related meditations or lectures | `RelatedContent` | A grid of your own |
| A free panel anchored to a control | `Popover` | |

## Playing something

| The job | Use | Not |
| --- | --- | --- |
| A video | `VideoPlayer` | A bare `<video>` |
| A guided meditation, with its frames and music | `MeditationPlayer` | `AudioPlayer` |
| A list of songs with filters and a player | `MusicLibrary` | `Playlist` and `AudioPlayer` wired by hand |
| The transport of a playlist someone else holds | `AudioPlayer` | `MeditationPlayer` |
| Audio that would not load, in a player of your own | `PlaybackError` | An `Alert` of your own |
| The songs of a playlist, to pick from | `Playlist` | A list of `Button`s |

## Saying what happened

| The job | Use | Not |
| --- | --- | --- |
| A page or a part that failed to load | `ErrorFallback` | A message of your own |
| A notice, a failure or a confirmation in a page or a form | `Alert`, its next steps as children | A tinted box of your own |
| What is wrong with one answer | `InputField`'s `error` | An `Alert` beside the field |
| Waiting for one part | `Spinner` | |
| A control that is busy | `Button` with `loading` | A `Spinner` beside it |
