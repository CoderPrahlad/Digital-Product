(() => {
  const form = document.getElementById('demo-editor');
  const field = name => form.elements.namedItem(name).value.trim();
  const heading = form.querySelector('[data-default-name]');
  const user = form.querySelector('[data-role=user]');
  const admin = form.querySelector('[data-role=admin]');
  const image = form.querySelector('.de-cover img');
  const warning = form.querySelector('.de-image-error');

  function previewButtons() {
    heading.textContent = field('display_name') || heading.dataset.defaultName;
    user.hidden = !field('user[url]');
    admin.hidden = !field('admin[url]');
    admin.textContent = field('admin[label]') || 'Admin Demo';
    form.querySelector('.de-empty').hidden = !(user.hidden && admin.hidden);
  }
  function previewImage() {
    const url = field('preview');
    image.hidden = true;
    warning.hidden = true;
    if (!url) return;
    if (!/^https?:\/\//i.test(url) || !form.elements.preview.validity.valid) {
      warning.hidden = false;
      return;
    }
    image.src = url;
  }
  image.onload = () => { image.hidden = false; };
  image.onerror = () => { warning.hidden = false; };
  form.addEventListener('input', previewButtons);
  form.elements.preview.addEventListener('change', previewImage);
  previewButtons();
  previewImage();
})();
