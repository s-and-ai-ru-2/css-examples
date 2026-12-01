# R56-T045 browser check

- Node: v24.7.0
- Playwright: 1.65.1
- Browser: 159.0.8154.6

## Input

```json
{
  "page": "learn/writing-modes/float.html",
  "viewport": "1280x800",
  "imageFixture": "learn/writing-modes/big-star.png",
  "contexts": 2
}
```

## Baseline

```json
{
  "viewport": [
    1280,
    800
  ],
  "localImage": {
    "source": "big-star.png",
    "naturalWidth": 60
  },
  "externalRequests": 0,
  "dynamicClockOrRandomness": "none on this static page"
}
```

## Expected

```json
{
  "sameRenderedDomAndLayoutAcrossFreshContexts": true,
  "localImageLoads": true,
  "externalRequests": 0,
  "resetRestoresOriginalDemo": true
}
```

## Actual

```json
{
  "browserVersion": "159.0.8154.6",
  "editedInlineSize": "400px",
  "resetEditorContainsDefault": true,
  "contextSummaries": [
    {
      "content": "This box uses logical properties. The star image has been floated inline-start, it also has a margin on the inline-end and block-end.",
      "image": {
        "alt": "star",
        "complete": true,
        "naturalWidth": 60,
        "src": "big-star.png"
      },
      "layout": {
        "height": 289.9375,
        "width": 200,
        "x": 21,
        "y": 21,
        "writingMode": "horizontal-tb"
      },
      "viewport": [
        1280,
        800
      ]
    },
    {
      "content": "This box uses logical properties. The star image has been floated inline-start, it also has a margin on the inline-end and block-end.",
      "image": {
        "alt": "star",
        "complete": true,
        "naturalWidth": 60,
        "src": "big-star.png"
      },
      "layout": {
        "height": 289.9375,
        "width": 200,
        "x": 21,
        "y": 21,
        "writingMode": "horizontal-tb"
      },
      "viewport": [
        1280,
        800
      ]
    }
  ],
  "externalRequests": []
}
```

## Unexpected page errors

None.

## Result

Passed.
