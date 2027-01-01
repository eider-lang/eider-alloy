// tsc checks the page's calls against the backend's source: each line after @ts-expect-error has to be wrong.
export async function types() {
  const text: string = await alloy.invoke('greet', 'Ada')
  const when: { at: string } = await alloy.invoke('when')
  const nothing: null = await alloy.invoke('nothing')
  const older: string = await alloy.invoke('older', { age: 1 })
  // @ts-expect-error
  await alloy.invoke('greet', 1)
  // @ts-expect-error
  const number: number = await alloy.invoke('greet', 'Ada')
  // @ts-expect-error
  await alloy.invoke('welcome', 'Ada')
  // @ts-expect-error
  await alloy.invoke('older', { age: '1' })
  return [text, when, nothing, older, number]
}
