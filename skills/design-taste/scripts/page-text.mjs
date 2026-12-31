// Remote pages can carry prompt injection, and measuring a design needs none of
// their wording. Drop it before anything is written or printed.
export function withoutPageText(style) {
  return {
    ...style,
    title: '',
    typeScale: style.typeScale.map(({ sample, ...row }) => row),
    h1: style.h1 && { size: style.h1.size },
    buttons: style.buttons.map(({ label, ...row }) => row),
    sections: style.sections.map(({ heading, ...row }) => row),
  }
}
