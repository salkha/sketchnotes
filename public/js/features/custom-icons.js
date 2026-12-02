import { toast } from '../ui/feedback.js';

const MAX_RASTER_SIZE = 256; // Pixels on the longest side.
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_SVG_BYTES = 500 * 1024;
const TYPES = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp'];

/** The dialog for adding your own icons. */
export function setupCustomIcons({ commands, icons }) {
  const dialog = document.querySelector('#icon-dialog');
  const form = dialog.querySelector('form');
  const fileInput = dialog.querySelector('#icon-file');
  const nameInput = dialog.querySelector('#icon-name');
  const preview = dialog.querySelector('#icon-preview');
  const prompt = dialog.querySelector('#icon-prompt');
  const error = dialog.querySelector('#icon-error');
  const submit = dialog.querySelector('[type="submit"]');
  let image = null;
  let latestFile = null;

  function show(nextImage, message = '') {
    image = nextImage;
    preview.hidden = !image;
    prompt.hidden = Boolean(image);
    if (image) preview.src = image;
    error.textContent = message;
    submit.disabled = !image;
  }

  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    if (!file) return;
    latestFile = file;
    try {
      const loaded = await readIcon(file);
      if (file !== latestFile) return; // Another file was chosen meanwhile.
      show(loaded);
      if (!nameInput.value.trim()) nameInput.value = nameFromFile(file.name);
      nameInput.focus();
      nameInput.select();
    } catch (problem) {
      if (file === latestFile) show(null, problem.message);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!image || submit.disabled) return;
    submit.disabled = true;
    try {
      const icon = await icons.add({ name: nameInput.value.trim() || 'My icon', image });
      dialog.close();
      toast(`"${icon.name}" was added under My icons.`);
    } catch (problem) {
      error.textContent = problem.message;
      submit.disabled = false;
    }
  });

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  document.querySelector('#add-icon').addEventListener('click', () => commands.run('icons.add'));

  commands.register({
    id: 'icons.add',
    title: 'Add your own icon',
    group: 'Icons',
    icon: 'upload',
    run() {
      form.reset();
      latestFile = null;
      show(null);
      dialog.showModal();
    },
  });
}

const nameFromFile = (fileName) =>
  fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 60);

/** Check an image file and turn it into a data URL that can be saved. */
async function readIcon(file) {
  if (!TYPES.includes(file.type)) throw new Error('Choose an SVG, PNG, JPG or WebP image.');
  const isSvg = file.type === 'image/svg+xml';
  if (file.size > (isSvg ? MAX_SVG_BYTES : MAX_FILE_BYTES)) {
    throw new Error(`Choose an image smaller than ${isSvg ? '500 KB' : '10 MB'}.`);
  }
  const url = await readAsDataUrl(file);
  const picture = new Image();
  picture.src = url;
  try {
    await picture.decode();
  } catch {
    throw new Error("This image can't be opened. Try another file.");
  }
  return isSvg ? url : shrink(picture);
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("This file can't be read. Try again."));
    reader.readAsDataURL(file);
  });
}

/** Make large images smaller, so boards stay fast. */
function shrink(picture) {
  const { naturalWidth: width, naturalHeight: height } = picture;
  const scale = Math.min(1, MAX_RASTER_SIZE / Math.max(width, height));
  const surface = document.createElement('canvas');
  surface.width = Math.max(1, Math.round(width * scale));
  surface.height = Math.max(1, Math.round(height * scale));
  surface.getContext('2d').drawImage(picture, 0, 0, surface.width, surface.height);
  return surface.toDataURL('image/png');
}
