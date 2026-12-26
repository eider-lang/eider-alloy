const $ = (id) => document.getElementById(id)

$('greet').onclick = async () => ($('answer').textContent = await alloy.invoke('greet', $('name').value))
$('fail').onclick = () => alloy.invoke('fail').catch((error) => ($('error').textContent = error.message))
$('more').onclick = () => import('./lazy.js').then((lazy) => lazy.show())
