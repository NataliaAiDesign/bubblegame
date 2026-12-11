/* Which build is running, for the debug menu. This is the stand-in for the app run from its sources; tools/build.py writes the real one
   into dist/app/src/build-info.js: the commit it was built from. */
export const build = { id: "dev", date: "" };
