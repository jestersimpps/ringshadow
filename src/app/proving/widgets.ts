export interface Choice<T> {
  value: T
  label: string
}

export interface Group {
  label: string
  options: readonly Choice<string>[]
}

export interface ChoiceSet<T> {
  set: HTMLFieldSetElement
  mark: (value: T) => void
  enable: (on: boolean) => void
}

export const choices = <T>(legend: string, options: readonly Choice<T>[], current: T, pick: (value: T) => void): ChoiceSet<T> => {
  const set = document.createElement('fieldset')
  const title = document.createElement('legend')
  title.textContent = legend
  const mark = (value: T): void => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i]?.value === value)))
  const buttons = options.map((o) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = o.label
    b.addEventListener('click', () => {
      mark(o.value)
      pick(o.value)
    })
    return b
  })
  mark(current)
  set.append(title, ...buttons)
  return { set, mark, enable: (on) => buttons.forEach((b) => (b.disabled = !on)) }
}

export const picker = (label: string, groups: readonly Group[], current: string | null, prompt: string | null, pick: (value: string) => void): HTMLSelectElement => {
  const select = document.createElement('select')
  select.setAttribute('aria-label', label)
  if (prompt) select.add(new Option(prompt, ''))
  for (const g of groups) {
    const group = document.createElement('optgroup')
    group.label = g.label
    group.append(...g.options.map((o) => new Option(o.label, o.value, false, o.value === current)))
    select.append(group)
  }
  select.addEventListener('change', () => {
    if (!select.value) return
    pick(select.value)
    if (prompt) select.value = ''
  })
  return select
}
