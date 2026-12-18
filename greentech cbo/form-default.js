/* ════════════════════════════════════════════════════════════════════════
   BUILT-IN QUESTIONS (form-default.js)
   This is the form members see when the admin has not changed anything, or when
   the phone cannot reach Firebase. Once the admin edits the form on the admin page,
   the edited copy (saved in Firestore at config/form) is used instead.

   LISTS      the dropdown options. The admin can edit every list.
   PAGES      each page of the notebook, with its questions.

   QUESTION TYPES
     text  tel  textarea  number  money  date  select  dropother  checks
     yesno  checkbox  rating  note
     dropother = a dropdown that also lets the member write their own answer.
                 Add  gps:true  to show the "Use my location" button.
     checks    = tick pills. Add  other:true  to let people write an extra answer.

   QUESTION FIELDS
     id        short name with no spaces (used as the column name in the CSV)
     type      one of the types above
     label     the question shown to the member
     help      small grey hint (optional)
     required  true or false
     list      name of the list in LISTS (for select, dropother, checks)
     showIf    { q:'planted', eq:'Yes' } shows this question only when that answer matches
   ════════════════════════════════════════════════════════════════════════ */
window.GT_DEFAULT_FORM = {
  version: 1,
  lists: {
    roles: ['Chairperson', 'Vice chairperson', 'Secretary', 'Treasurer', 'Organiser', 'Nursery manager', 'Volunteer', 'Member'],
    activities: ['Tree planting', 'Seedling nursery work', 'Watering or tree care', 'Clean-up', 'School visit', 'Training', 'Meeting', 'Fundraiser'],
    places: ['Chinga', 'Nyeri town', 'Karatina', 'Mathari', 'Mt Kenya foothills', 'Aberdares'],
    species: ['Grevillea', 'Cypress', 'Avocado', 'Macadamia', 'Indigenous trees', 'Fruit trees'],
    care: ['Watering', 'Weeding', 'Mulching', 'Fencing', 'Pruning'],
    challenges: ['Water shortage', 'Pests or disease', 'Livestock damage', 'Lack of tools', 'Lack of seedlings', 'Bad weather', 'Low turn-up']
  },
  pages: [
    { id: 'who', title: 'Who you are', intro: 'Write your details once. If you tick the box at the bottom, this phone will remember them.', questions: [
      { id: 'name', type: 'text', label: 'Your full name', required: true, auto: 'name' },
      { id: 'phone', type: 'tel', label: 'Phone number', help: 'So the admin can reach you if needed.', required: true, auto: 'tel' },
      { id: 'home', type: 'text', label: 'Where are you from?', help: 'Village, ward or town.', required: true },
      { id: 'role', type: 'dropother', label: 'Your role in the group', help: 'Pick one, or write your own.', required: true, list: 'roles' }
    ]},
    { id: 'activity', title: 'The activity', intro: 'Tell us what the group did today.', questions: [
      { id: 'activity', type: 'dropother', label: 'Activity carried out', help: 'Pick one, or write your own.', required: true, list: 'activities' },
      { id: 'date', type: 'date', label: 'Date of the activity', required: true, today: true },
      { id: 'place', type: 'dropother', label: 'Place of the activity', help: 'Pick one or write it. The location button saves the map position.', required: true, list: 'places', gps: true },
      { id: 'story', type: 'textarea', label: 'Describe the event in your own words', help: 'What happened? Who came? How did it go?', required: true }
    ]},
    { id: 'people', title: 'People and money', intro: 'Numbers help the admin report to our partners.', questions: [
      { id: 'attended', type: 'number', label: 'Total members who attended', required: true, min: 1 },
      { id: 'present', type: 'textarea', label: 'Names of members present', help: 'Optional. Write the names, one after another.', required: false },
      { id: 'money', type: 'money', label: 'Money used (Ksh)', help: 'Only the money spent on this activity.', required: true }
    ]},
    { id: 'trees', title: 'The trees', intro: 'This tray of seedlings grows as you fill in the notebook.', questions: [
      { id: 'planted', type: 'yesno', label: 'Did you plant any trees?', required: true },
      { id: 'plantedCount', type: 'number', label: 'How many trees were planted?', required: true, min: 1, showIf: { q: 'planted', eq: 'Yes' } },
      { id: 'species', type: 'checks', label: 'Which tree species?', required: false, list: 'species', other: true, showIf: { q: 'planted', eq: 'Yes' } },
      { id: 'cared', type: 'checkbox', label: 'We took care of trees or seedlings', help: 'Tick if you did any care work.' },
      { id: 'careTypes', type: 'checks', label: 'What care did you give?', list: 'care', other: true, showIf: { q: 'cared', eq: true } },
      { id: 'caredCount', type: 'number', label: 'About how many trees or seedlings did you care for?', min: 0, showIf: { q: 'cared', eq: true } }
    ]},
    { id: 'wrap', title: 'Wrap-up', intro: 'Almost done. Anything that was hard, or anything we should know?', questions: [
      { id: 'challenges', type: 'checks', label: 'Challenges faced', list: 'challenges', other: true },
      { id: 'notes', type: 'textarea', label: 'Anything the admin should know or fix?', help: 'Optional.' },
      { id: 'rating', type: 'rating', label: 'How did the day go?', help: 'Tap a leaf. 5 is excellent.' },
      { id: 'photoNote', type: 'note', label: 'Have photos or videos?', help: 'Photo upload is not available here yet. Send them on WhatsApp to 0705455312 and mention the date and place.' }
    ]}
  ]
};
