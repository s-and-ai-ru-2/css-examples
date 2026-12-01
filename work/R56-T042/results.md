# R56-T042 browser check

- Node: v24.7.0
- Playwright: 1.65.1
- Browser: 159.0.8154.6

## Input

```json
{
  "page": "learn/media-queries/or.html",
  "viewports": [
    "360x800",
    "1280x800"
  ]
}
```

## Baseline

```json
{
  "viewportResults": [
    {
      "width": 360,
      "documentWidth": 360,
      "bodyColor": "rgb(0, 0, 0)",
      "paragraphs": 2
    },
    {
      "width": 1280,
      "documentWidth": 1280,
      "bodyColor": "rgb(0, 0, 255)",
      "paragraphs": 2
    }
  ],
  "horizontalOverflow": false,
  "contentOrderPreserved": true
}
```

## Expected

```json
{
  "horizontalOverflow": false,
  "paragraphs": 2,
  "contentOrderPreserved": true,
  "bodyColorAtPortraitMobile": "rgb(0, 0, 0)",
  "bodyColorAtWideViewport": "rgb(0, 0, 255)"
}
```

## Actual

```json
{
  "browserVersion": "159.0.8154.6",
  "viewports": [
    {
      "bodyColor": "rgb(0, 0, 0)",
      "documentWidth": 360,
      "paragraphCount": 2,
      "paragraphStarts": [
        "One November night in the year 1",
        "Before that night—a memorable ni"
      ],
      "viewportWidth": 360
    },
    {
      "bodyColor": "rgb(0, 0, 255)",
      "documentWidth": 1280,
      "paragraphCount": 2,
      "paragraphStarts": [
        "One November night in the year 1",
        "Before that night—a memorable ni"
      ],
      "viewportWidth": 1280
    }
  ]
}
```

## Unexpected page errors

None.

## Result

Passed.
