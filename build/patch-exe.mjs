// exe 아이콘·버전 정보 넣기 (wine 없이)
import * as ResEdit from 'resedit';
import fs from 'fs';
const [exe, ico, ver] = process.argv.slice(2);
const data = fs.readFileSync(exe);
const res = ResEdit.NtExecutableResource.from(ResEdit.NtExecutable.from(data, { ignoreCert: true }));
const exeObj = ResEdit.NtExecutable.from(data, { ignoreCert: true });
const r = ResEdit.NtExecutableResource.from(exeObj);
const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(ico));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(r.entries);
const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(r.entries, gid, lang, iconFile.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(r.entries)[0];
const [a, b, c] = ver.split('.').map(Number);
vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  FileDescription: '231 포스트잇', ProductName: '231 포스트잇', CompanyName: 'Lee Sang Il',
  LegalCopyright: 'Made by Lee Sang Il', OriginalFilename: '231PostIt.exe', InternalName: '231PostIt',
  FileVersion: ver, ProductVersion: ver
});
vi.outputToResourceEntries(r.entries);
r.outputResource(exeObj);
fs.writeFileSync(exe, Buffer.from(exeObj.generate()));
console.log('patched', exe);
