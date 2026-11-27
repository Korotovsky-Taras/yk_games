// Картинки для раскраски — все файлы из pictures/: добавили файл, и он появился в игре.
// id — имя файла без расширения, по нему сохраняется раскраска.

const files = import.meta.glob<string>('./pictures/*.{jpg,jpeg,png}', { eager: true, import: 'default' });

export type Picture = { id: string; src: string };

export const pictures: Picture[] = Object.keys(files)
  .sort()
  .map((path) => ({ id: path.replace(/^.*\//, '').replace(/\.\w+$/, ''), src: files[path] }));
