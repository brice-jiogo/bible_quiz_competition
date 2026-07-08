const fs = require('fs');
let code = fs.readFileSync('src/pages/Profile.tsx', 'utf8');

if (!code.includes('isDonator')) {
  // Add state for contributions
  code = code.replace(
    'const [loadingComps, setLoadingComps] = useState(true);',
    'const [loadingComps, setLoadingComps] = useState(true);\n  const [isDonator, setIsDonator] = useState(false);'
  );

  // Update fetchComps to also fetch contributions
  code = code.replace(
    /const fetchComps = async \(\) => {[\s\S]*?fetchComps\(\);/m,
    `const fetchData = async () => {
      try {
        // Fetch competitions
        const qComps = query(collection(db, 'competitions'), where('organizerUid', '==', user.uid));
        const snapComps = await getDocs(qComps);
        const comps = snapComps.docs.map(d => ({ id: d.id, ...d.data() } as Competition));
        comps.sort((a, b) => (b.startAt?.getTime() || 0) - (a.startAt?.getTime() || 0));
        setMyCompetitions(comps);

        // Fetch contributions to check donator status
        const qContribs = query(collection(db, 'contributions'), where('userId', '==', user.uid));
        const snapContribs = await getDocs(qContribs);
        setIsDonator(!snapContribs.empty);
      } catch (e) {
        console.error("Error fetching user data", e);
      } finally {
        setLoadingComps(false);
      }
    };
    fetchData();`
  );

  // Add Donateur badge
  code = code.replace(
    '{isPremium && (',
    `{isDonator && (
                <div className="flex items-center space-x-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-4 py-1.5 rounded-lg font-bold text-sm shadow-lg shadow-emerald-500/20 border border-emerald-500/50">
                  <Star className="w-4 h-4 text-emerald-100" />
                  <span>Donateur</span>
                </div>
              )}
              {isPremium && (`
  );
  
  fs.writeFileSync('src/pages/Profile.tsx', code);
  console.log('Profile updated successfully.');
} else {
  console.log('Profile already has donator check.');
}
