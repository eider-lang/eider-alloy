await alloy.invoke('pid').catch((error) => alloy.invoke('hear', error.kind))
setInterval(() => alloy.window.close(), 100)
