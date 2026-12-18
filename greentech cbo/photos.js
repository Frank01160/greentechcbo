/* ════════════════════════════════════════════════════════════════════════
   GREENTECH MAZINGIRA CBO: PHOTO LIST (photos.js)

   This is the ONLY file you need to edit to change the photo sea.
   Every glass bubble in the sea shows one photo. Photos come from TWO places and are mixed:
     A. Pictures you put on GitHub (listed in GALLERY_ALBUMS below)
     B. Pictures in your shared Google Drive folder (GALLERY_DRIVE below)
   Until real photos load, the bubbles show sample pictures drawn by code.

   A. ADDING PHOTOS ON GITHUB (the admin page cannot upload yet)
     1. Open your GitHub repository and go to the folder  images/gallery
        (the link is GALLERY_REPO_IMAGES below; replace it with your real link).
     2. Click "Add file", then "Upload files", and drop your pictures in.
        Tips: .jpg, about 1600 pixels wide, under 400 KB each.
              Names with letters, numbers and dashes only, for example chinga-falls-1.jpg
     3. Open this file on GitHub, click the pencil icon, and make sure the album below has a
        photo line pointing at your file, then click "Commit changes". The site updates in about a minute.

   B. SHOWING YOUR GOOGLE DRIVE PHOTOS (3 steps, free)
     1. In Google Drive, right-click the photo folder > Share > General access >
        "Anyone with the link" > Viewer. Copy the link.
     2. Get a free Google API key:
          a. Go to https://console.cloud.google.com and create a project (any name).
          b. "APIs and Services" > "Library" > search "Google Drive API" > Enable.
          c. "APIs and Services" > "Credentials" > "Create credentials" > "API key".
          d. Click the key > "Application restrictions" > "Websites" and add your website address
             (for example https://your-site.vercel.app/*). Under "API restrictions" pick only Google Drive API.
             This stops other people from using your key.
     3. Paste the folder link and the key into GALLERY_DRIVE below.
   If the admin page saves a Drive link in Settings, that link is used automatically.
   Some of the Drive photos (not all) are shown, picked at random each visit. Ten bubbles
   near the end of the dive rise only from the Drive folder.

   THE FIELDS OF AN ALBUM
     id      a short name with no spaces
     title   what visitors see on the photo
     icon    one of: leaf plant water school clean nursery mountain people garden fruit
     place   where it happened
     date    when it happened (any text you like)
     photos  use  photosFor('id', 6)  for files named id-1.jpg to id-6.jpg,
             or write each one by hand to give it its own caption.
   THE ALBUMS BELOW ARE SAMPLES. Change the titles, places and dates to match your events.
   ════════════════════════════════════════════════════════════════════════ */

/* B. Google Drive */
window.GALLERY_DRIVE = {
  folderLink: 'https://drive.google.com/drive/folders/PASTE-YOUR-FOLDER-ID',  /* the shared folder link */
  apiKey: 'PASTE-GOOGLE-API-KEY',                                             /* the key from step 2 */
  max: 30                                                                     /* how many Drive photos to try each visit */
};

/* The pop-up card on this page. Leave sponsorId out to show the next event instead.
   If Firebase is connected, the card uses what the admin saved in Adverts and Events. */
window.GALLERY_POPUP = { enabled: true, delaySec: 20, showSec: 10 };
window.GALLERY_EVENTS = [   /* shown when Firebase is not connected. Dates are year-month-day. */
  { title: 'Chinga tree planting day', date: '2027-01-10', time: '09:00', place: 'Chinga, Nyeri', description: 'Bring water and friends. Seedlings provided.' }
];

/* the folder that holds the photos, and the link the admin page will show */
window.GALLERY_FOLDER = 'images/gallery/';
window.GALLERY_REPO_IMAGES = 'https://github.com/YOUR-NAME/YOUR-REPO/tree/main/images/gallery'; /* TODO: replace with your real repository link */

/* makes the list  id-1.jpg ... id-N.jpg  (captions can be added by hand later) */
function photosFor(id, count, caption) {
  return Array.from({ length: count }, (_, i) => ({ src: window.GALLERY_FOLDER + id + '-' + (i + 1) + '.jpg', caption: caption ? caption + ' (' + (i + 1) + ')' : '' }));
}

window.GALLERY_ALBUMS = [
  { id: 'chinga-falls', title: 'Chinga Falls visit', icon: 'water', place: 'Chinga, Nyeri', date: 'Sample date', photos: photosFor('chinga-falls', 7, 'Members at the falls') },
  { id: 'community-planting', title: 'Community tree planting', icon: 'plant', place: 'Nyeri', date: 'Sample date', photos: photosFor('community-planting', 8) },
  { id: 'school-green-day', title: 'School green day', icon: 'school', place: 'Nyeri', date: 'Sample date', photos: photosFor('school-green-day', 6) },
  { id: 'river-cleanup', title: 'River bank clean-up', icon: 'clean', place: 'Nyeri', date: 'Sample date', photos: photosFor('river-cleanup', 6) },
  { id: 'seedling-nursery', title: 'Seedling nursery', icon: 'nursery', place: 'Nyeri', date: 'Sample date', photos: photosFor('seedling-nursery', 7) },
  { id: 'mount-kenya-walk', title: 'Mount Kenya foothills walk', icon: 'mountain', place: 'Mount Kenya foothills', date: 'Sample date', photos: photosFor('mount-kenya-walk', 6) },
  { id: 'members-meeting', title: "Members' meeting", icon: 'people', place: 'Nyeri', date: 'Sample date', photos: photosFor('members-meeting', 5) },
  { id: 'tree-care-day', title: 'Tree care and watering', icon: 'plant', place: 'Nyeri', date: 'Sample date', photos: photosFor('tree-care-day', 6) },
  { id: 'kitchen-garden', title: 'Kitchen garden lesson', icon: 'garden', place: 'Nyeri', date: 'Sample date', photos: photosFor('kitchen-garden', 6) },
  { id: 'market-cleanup', title: 'Market clean-up', icon: 'clean', place: 'Nyeri town', date: 'Sample date', photos: photosFor('market-cleanup', 5) },
  { id: 'rain-harvesting', title: 'Rain harvesting demo', icon: 'water', place: 'Nyeri', date: 'Sample date', photos: photosFor('rain-harvesting', 5) },
  { id: 'fruit-tree-day', title: 'Fruit tree day', icon: 'fruit', place: 'Nyeri', date: 'Sample date', photos: photosFor('fruit-tree-day', 7) },
  { id: 'aberdares-walk', title: 'Aberdares forest walk', icon: 'mountain', place: 'Aberdares', date: 'Sample date', photos: photosFor('aberdares-walk', 6) },
  { id: 'youth-planting', title: 'Youth group planting', icon: 'people', place: 'Nyeri', date: 'Sample date', photos: photosFor('youth-planting', 8) },
  { id: 'church-grounds', title: 'Church grounds planting', icon: 'plant', place: 'Nyeri', date: 'Sample date', photos: photosFor('church-grounds', 5) },
  { id: 'seed-collection', title: 'Seed collection', icon: 'nursery', place: 'Nyeri', date: 'Sample date', photos: photosFor('seed-collection', 6) },
  { id: 'tree-naming', title: 'Tree naming ceremony', icon: 'people', place: 'Nyeri', date: 'Sample date', photos: photosFor('tree-naming', 5) },
  { id: 'compost-day', title: 'Compost and soil day', icon: 'garden', place: 'Nyeri', date: 'Sample date', photos: photosFor('compost-day', 6) },
  { id: 'bird-morning', title: 'Bird watching morning', icon: 'leaf', place: 'Nyeri', date: 'Sample date', photos: photosFor('bird-morning', 5) },
  { id: 'open-air-training', title: 'Open-air training', icon: 'school', place: 'Nyeri', date: 'Sample date', photos: photosFor('open-air-training', 6) },
  { id: 'river-planting', title: 'Planting by the river', icon: 'water', place: 'Nyeri', date: 'Sample date', photos: photosFor('river-planting', 7) },
  { id: 'partners-visit', title: "Partners' visit", icon: 'people', place: 'Nyeri', date: 'Sample date', photos: photosFor('partners-visit', 5) },
  { id: 'school-fence', title: 'Greening the school fence', icon: 'plant', place: 'Nyeri', date: 'Sample date', photos: photosFor('school-fence', 6) },
  { id: 'first-planting', title: 'Our first planting', icon: 'plant', place: 'Nyeri', date: 'Sample date', photos: photosFor('first-planting', 6) },
];