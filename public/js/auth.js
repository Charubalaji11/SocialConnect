const form = document.getElementById('auth');
form.onsubmit = async e => {
  e.preventDefault();
  const error = form.querySelector('.error');
  try {
    const res = await fetch(`/api/auth/${form.dataset.mode}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    if (!res.ok) return error.textContent = (await res.json()).error;
    location.href = '/';
  } catch { error.textContent = 'Cannot reach the server. Try again.'; }
};
