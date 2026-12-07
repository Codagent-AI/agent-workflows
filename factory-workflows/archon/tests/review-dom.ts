import { runInNewContext } from 'node:vm';
import { pageHtml } from '../.archon/workflows/codagent/.shared/lib/publish-review.ts';

export class Element {
  id = '';
  className = '';
  private text = '';
  value = '';
  href = '';
  scrollLeft = 0;
  scrollTop = 0;
  clientWidth = 0; style: Record<string, string> = {}; disabled = false;
  checked = false;
  onclick?: () => void;
  type = '';
  open = false;
  scrolled = false;
  showModal() { this.open = true; }
  close() { this.open = false; this.listeners.get('close')?.(); }
  remove() {}
  focus() {}
  scrollIntoView() { this.scrolled = true; }
  hidden = false;
  children: Element[] = [];
  dataset: Record<string, string> = {};
  listeners = new Map<string, () => void>();
  classList = {
    add: (name: string) => { this.className += ` ${name}`; },
    contains: (name: string) => this.className.split(' ').includes(name),
    toggle: (name: string, value = !this.classList.contains(name)) => {
      this.className = [...this.className.split(' ').filter(part => part && part !== name), ...(value ? [name] : [])].join(' ');
      return value;
    },
  };
  prepend(child: Element) { this.children.unshift(child); }
  get textContent(): string { return this.text + this.children.map(child => child.textContent).join(''); }
  set textContent(value: string) { this.text = value; this.children = []; }
  byTag(tag: string): Element[] { return [...(this.tag === tag ? [this] : []), ...this.children.flatMap(child => child.byTag(tag))]; }
  get tagName() { return this.tag.toUpperCase(); }
  constructor(readonly tag: string) {}
  append(...children: (Element | string)[]) {
    for (const child of children) {
      if (child instanceof Element) this.children.push(child);
      else { const text = new Element('#text'); text.textContent = child; this.children.push(text); }
    }
  }
  appendChild(child: Element) { this.append(child); return child; }
  replaceChildren(...children: Element[]) { this.children = children; }
  attributes = new Map<string, string>();
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  addEventListener(event: string, handler: () => void) { this.listeners.set(event, handler); }
  querySelector(selector: string) {
    return selector === 'input:checked' ? this.byTag('input').find(input => input.checked) : undefined;
  }
  querySelectorAll(tag: string) { return this.byTag(tag); }
  createTHead() { return this.appendChild(new Element('thead')); }
  createTBody() { return this.appendChild(new Element('tbody')); }
  insertRow() { return this.appendChild(new Element('tr')); }
  find(className: string): Element | undefined {
    return this.className.split(' ').includes(className) ? this
      : this.children.map(child => child.find(className)).find(Boolean);
  }
}

export function render(data: unknown, stored: unknown = null, fetch?: (url: string, options: RequestInit) => Promise<Response>) {
  const selectors = new Map<string, Element>();
  const querySelector = (key: string) => {
    if (!selectors.has(key)) selectors.set(key, new Element(key));
    return selectors.get(key) as Element;
  };
  querySelector('#page-data').textContent = JSON.stringify(data);
  querySelector('#sent-answers').textContent = JSON.stringify(stored);
  const html = pageHtml(data);
  const script = html.split('<script>').at(-1)?.split('</script>')[0] ?? '';
  runInNewContext(script, { URL, location: { href: fetch ? 'https://archon.test/api/artifacts/run/review-page.html' : 'file:///review.html' }, window: { fetch, addEventListener() {}, removeEventListener() {} },
    document: { querySelector, createElement: (tag: string) => new Element(tag), body: querySelector('body') } });
  return querySelector;
}
