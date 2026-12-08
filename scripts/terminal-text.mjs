export function terminalText(value) {
  return String(value ?? "").replace(/[\u0000-\u001F\u007F-\u009F]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code === 0x1b) return "^[";
    if (code < 32) return `^${String.fromCharCode(code + 64)}`;
    return `\\u${code.toString(16).padStart(4, "0")}`;
  });
}
