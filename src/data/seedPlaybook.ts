import type { PlaybookData } from '../types/playbook';

export const HERO_BANNER_IMAGE = '/src/assets/images/mahanyasam_hero_banner_1798340178636.jpg';
export const DHYANAM_DIAGRAM_IMAGE = '/src/assets/images/dhyanam_mudra_diagram_1798340179343.jpg';
export const NYASA_GUIDE_IMAGE = '/src/assets/images/nyasa_placement_guide_1798340180480.jpg';

export function createSeedPlaybook(): PlaybookData {
  return {
    id: 'pb_mahanyasam_default',
    title: 'Sri Rudram Mahanyasam',
    subtitle: 'A serene companion for daily parayanam, swara practice, and contemplative study.',
    version: 1,
    updatedAt: new Date().toISOString(),
    chapters: [
      {
        id: 'ch_dhyanam',
        title: 'Dhyanam & Sankalpam',
        description:
          'Opening invocations, achamanam, pranayama, and sacred resolution before beginning Mahanyasa parayanam.',
        order: 0,
        tables: [],
      },
      {
        id: 'ch_nyasah',
        title: 'Nyasah',
        description:
          'Sequential consecration of the hands, limbs, and energy centers (Kara Nyasa, Anga Nyasa, and Dasha Vidha Nyasa).',
        order: 1,
        tables: [],
      },
    ],
    slokas: [
      {
        id: 'sl_dhyanam_1',
        chapterId: 'ch_dhyanam',
        title: 'Prarthana — Opening Invocation to Maha Ganapati',
        order: 0,
        telugu: `ఓం గణానాం త్వా గణపతిం హవామహే
కవిం కవీనాముపమశ్రవస్తమమ్ |
జ్యేష్ఠరాజం బ్రహ్మణాం బ్రహ్మణస్పత
ఆ నః శృణ్వన్నూతిభిః సీద సాదనమ్ ||`,
        devanagari: `ॐ गणानां त्वा गणपतिं हवामहे
कविं कवीनामुपमश्रवस्तमम् |
ज्येष्ठराजं ब्रह्मणां ब्रह्मणस्पत
आ नः शृण्वन्नूतिभिः सीद सादनम् ||`,
        transliteration: `Om gaṇānāṁ tvā gaṇapatiṁ havāmahe
kaviṁ kavīnām upamaśravastamam |
jyeṣṭharājaṁ brahmaṇāṁ brahmaṇaspata
ā naḥ śṛṇvann ūtibhiḥ sīda sādanam ||`,
        meaning:
          'We invoke You, O Lord of the sacred hosts, the wisest among the wise, whose renown is beyond comparison. O Supreme Lord of Vedic mantras, hearing our prayer, please come with Your blessings and abide in this seat of worship.',
        notes:
          'Recite with calm, even breath after Achamanam. Pause briefly after the second line before starting the closing benediction. Attach your preferred guru chanting audio or pravachana using the Upload Hub below.',
        media: {
          imageUrl: DHYANAM_DIAGRAM_IMAGE,
          imageName: 'Dhyana Mudra & Lotus Visualization',
        },
        tables: [
          {
            id: 'tbl_pada_artha_1',
            title: 'Pada-Artha (Word-by-Word Meaning)',
            headers: ['Word (Padam)', 'Meaning (Artham)', 'Spiritual / Practical Insight'],
            rows: [
              [
                'Gaṇānām / Gaṇapatim',
                'Of all hosts / Lord of the hosts',
                'Invokes harmony across the senses, mind, and inner faculties.',
              ],
              [
                'Kaviṁ kavīnām',
                'Poet/Seer among seers',
                'Cultivates subtle discernment before chanting Vedic hymns.',
              ],
              [
                'Brahmanaspate',
                'Lord of sacred mantra (Brahman)',
                'Aligns speech and intention with reverent stillness.',
              ],
              [
                'Sīda sādanam',
                'Take Your seat in this abode',
                'Establishes inner presence before proceeding to Sankalpam.',
              ],
            ],
            collapsed: false,
          },
        ],
      },
      {
        id: 'sl_nyasa_1',
        chapterId: 'ch_nyasah',
        title: 'Anga Nyasah — Placeholder for Heart & Crown Consecration',
        order: 0,
        telugu: `ఓం హృదయాయ నమః |
ఓం శిరసే స్వాహా |
ఓం శిఖాయై వషట్ |
ఓం కవచాయ హుమ్ |
ఓం నేత్రత్రయాయ వౌషట్ |
ఓం అస్త్రాయ ఫట్ |`,
        devanagari: `ॐ हृदयाय नमः |
ॐ शिरसे स्वाहा |
ॐ शिखायै वषट् |
ॐ कवचाय हुम् |
ॐ नेत्रत्रयाय वौषट् |
ॐ अस्त्राय फट् |`,
        transliteration: `Om hṛdayāya namaḥ |
Om śirase svāhā |
Om śikhāyai vaṣaṭ |
Om kavacāya hum |
Om netratrayāya vauṣaṭ |
Om astrāya phaṭ |`,
        meaning:
          'Consecration of the sacred centers: salutations to the heart, crown, tuft, protective armor, three eyes of wisdom, and dissolving shield. Edit this placeholder to add your exact sampradaya sequence and swara markings.',
        notes:
          'Follow the visual diagram to gently touch each corresponding point with the right hand while chanting calmly. You can add additional Nyasa slokas or attach a Google Flow video walkthrough.',
        media: {
          imageUrl: NYASA_GUIDE_IMAGE,
          imageName: 'Vedic Nyasa Placement Guide',
        },
        tables: [],
      },
    ],
  };
}
