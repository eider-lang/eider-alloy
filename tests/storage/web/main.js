const before = localStorage.getItem('k')
localStorage.setItem('k', 'kept')
setTimeout(() => alloy.invoke('seen', String(before)), 1000) // WebKit writes it a little later
