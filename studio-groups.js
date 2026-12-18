function plainTextControl(host, nodes) {
  const select = document.createElement('select');
  select.add(new Option('Залишити в поточній групі', ''));
  nodes.forEach((node, index) => select.add(new Option(node.closest('section')?.querySelector('h2')?.textContent || 'Група ' + (index + 1), String(index))));
  const label = document.createElement('label');
  label.textContent = 'Перемістити до групи';
  label.append(select);
  host.append(label);
  return select;
}

export function groupControl(host, item, nodes, move) {
  const allowed = nodes.filter(node => node !== item.parentElement);
  if (!allowed.length) return;
  const control = plainTextControl(host, allowed);
  control.addEventListener('change', () => {
    if (control.value !== '') move(allowed[Number(control.value)], item);
  });
}
