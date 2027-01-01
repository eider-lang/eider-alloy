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
  for await (const { n } of alloy.stream('count', 3)) n.toFixed()
  for await (const letter of alloy.stream('letters')) letter.toUpperCase()
  alloy.on('told', ({ n }) => n.toFixed())
  await alloy.binary('turned', new Uint8Array(1))
  const width: number = await alloy.invoke('second', 'kept')
  // @ts-expect-error
  alloy.stream('count', '3')
  // @ts-expect-error
  alloy.on('told', ({ m }) => m)
  // @ts-expect-error
  await alloy.binary('greet', new Uint8Array(1))
  return [text, when, nothing, older, number, width]
}
