import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Disc3, ChevronRight, Check, Music2, Globe, Mic2, ArrowLeft, Sparkles, Search } from "lucide-react";
import { savePrefs } from "@/lib/user-prefs";
import { supabase } from "@/lib/supabase";
import type { AuthUser } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

interface OnboardingProps {
  authUser: AuthUser | null;
  onComplete: () => void;
}

const LANGUAGES = [
  { id: "Punjabi", label: "Punjabi", artists: "Diljit Dosanjh · AP Dhillon · Karan Aujla" },
  { id: "Hindi", label: "Hindi", artists: "Arijit Singh · Shreya Ghoshal · Atif Aslam" },
  { id: "English", label: "English", artists: "Taylor Swift · Drake · The Weeknd" },
  { id: "Korean", label: "K-Pop", artists: "BTS · BLACKPINK · Stray Kids" },
  { id: "Spanish", label: "Spanish", artists: "Bad Bunny · J Balvin · Karol G" },
  { id: "Arabic", label: "Arabic", artists: "Amr Diab · Nancy Ajram · Fairuz" },
  { id: "Japanese", label: "Japanese", artists: "YOASOBI · Ado · Fujii Kaze" },
  { id: "French", label: "French", artists: "Stromae · Aya Nakamura · Jul" },
  { id: "Portuguese", label: "Portuguese", artists: "Anitta · Luisa Sonza · IZA" },
  { id: "Turkish", label: "Turkish", artists: "Tarkan · Sezen Aksu · Zara" },
  { id: "Tamil", label: "Tamil", artists: "Anirudh · Sid Sriram · A.R. Rahman" },
  { id: "Telugu", label: "Telugu", artists: "Thaman S · Sid Sriram · Devi Sri Prasad" },
  { id: "Bengali", label: "Bengali", artists: "Anupam Roy · Rupam Islam · Shreya Ghoshal" },
  { id: "Marathi", label: "Marathi", artists: "Ajay-Atul · Shankar Mahadevan · Avinash Vishwajeet" },
  { id: "Gujarati", label: "Gujarati", artists: "Kedar Pandit · Geeta Rabari · Army" },
  { id: "Kannada", label: "Kannada", artists: "Raghu Dixit · Sonu Nigam · Anuradha Paudwal" },
  { id: "Malayalam", label: "Malayalam", artists: "Vineeth Sreenivasan · Sid Sriram · KS Chithra" },
  { id: "Bhojpuri", label: "Bhojpuri", artists: "Pawan Singh · Khesari Lal Yadav · Nirahua" },
];

const ARTISTS_BY_LANG: Record<string, string[]> = {
  Punjabi: [
    "Diljit Dosanjh", "Karan Aujla", "AP Dhillon", "Sidhu Moosewala", "Shubh",
    "Guru Randhawa", "Hardy Sandhu", "Imran Khan", "Jazzy B", "Bohemia",
    "Amrit Maan", "Babbal Rai", "Mankirt Aulakh", "Ninja", "Sharry Maan",
    "Jordan Sandhu", "Garry Sandhu", "Parmish Verma", "Satinder Sartaaj", "Harbhajan Mann",
    "Gurdas Maan", "Hans Raj Hans", "Jass Manak", "Rajvir Jawanda", "Varinder Brar",
    "R Nait", "Harnoor", "Gippy Grewal", "Ranjit Bawa", "Kaur B",
    "Wazir Patar", "Tarsem Jassar", "Sukh-E Musical Doctorz", "Deep Money", "Akhil",
    "Sukha", "Kaka", "Karan Randhawa", "Ammy Virk", "Bilal Saeed",
    "Jass Bajwa", "Nijjar", "Himmat Sandhu", "Gurnam Bhullar", "Dilpreet Dhillon",
  ],
  Hindi: [
    "Arijit Singh", "Shreya Ghoshal", "Jubin Nautiyal", "Neha Kakkar", "Armaan Malik",
    "Atif Aslam", "Sonu Nigam", "Alka Yagnik", "Udit Narayan", "Kumar Sanu",
    "Lata Mangeshkar", "Mohammed Rafi", "Kishore Kumar", "A.R. Rahman", "Vishal Shekhar",
    "Pritam", "Shankar Ehsaan Loy", "Sunidhi Chauhan", "KK", "Shaan",
    "Darshan Raval", "B Praak", "Tulsi Kumar", "Dhvani Bhanushali", "Sachet-Parampara",
    "Honey Singh", "Badshah", "Raftaar", "Emiway Bantai", "DIVINE",
    "Raja Kumari", "Stebin Ben", "Yasser Desai", "Palak Muchhal", "Monali Thakur",
    "Antara Mitra", "Jonita Gandhi", "Amit Mishra", "Vishal Dadlani", "Sukhwinder Singh",
  ],
  English: [
    "Taylor Swift", "Drake", "The Weeknd", "Billie Eilish", "Ariana Grande",
    "Post Malone", "Dua Lipa", "Bruno Mars", "Harry Styles", "Ed Sheeran",
    "Kendrick Lamar", "SZA", "Olivia Rodrigo", "Travis Scott",
    "Beyoncé", "Rihanna", "Eminem", "Justin Bieber", "Lady Gaga",
    "Coldplay", "Adele", "Sam Smith", "Charlie Puth", "Shawn Mendes",
    "Doja Cat", "Megan Thee Stallion", "Lil Baby", "Lil Durk", "Gunna",
    "Jack Harlow", "Lizzo", "Steve Lacy", "Metro Boomin",
    "Lil Uzi Vert", "Playboi Carti", "Young Thug", "Future", "21 Savage",
    "Lana Del Rey", "Frank Ocean", "Daniel Caesar", "Giveon",
    "Tame Impala", "Arctic Monkeys", "The 1975", "Radiohead", "Green Day",
  ],
  Korean: [
    "BTS", "BLACKPINK", "Stray Kids", "TWICE", "aespa",
    "IVE", "NCT 127", "NewJeans", "ENHYPEN", "EXO",
    "SEVENTEEN", "MONSTA X", "GOT7", "SHINee", "Girls' Generation",
    "IU", "Zico", "G-Dragon", "CL", "Taeyang",
    "Tomorrow X Together", "LE SSERAFIM", "NMIXX", "STAYC", "ITZY",
    "Red Velvet", "BTOB", "WINNER", "iKON", "Block B",
    "PSY", "Rain", "BoA", "TVXQ", "Super Junior",
    "BIBI", "Dean", "Crush", "Zion.T", "Jay Park",
  ],
  Spanish: [
    "Bad Bunny", "J Balvin", "Maluma", "Shakira", "Karol G",
    "Ozuna", "Rauw Alejandro", "Daddy Yankee", "Becky G", "Nicki Nicole",
    "Anuel AA", "Myke Towers", "Farruko", "Jhay Cortez", "Sech",
    "Luis Fonsi", "Marc Anthony", "Enrique Iglesias", "Ricky Martin", "Camilo",
    "Peso Pluma", "Natanael Cano", "Eslabon Armado", "Grupo Frontera", "Christian Nodal",
    "Rosalía", "Aitana", "C. Tangana", "Miguel Bosé", "Alejandro Sanz",
    "Pitbull", "Wisin", "Yandel", "Nicky Jam", "Prince Royce",
  ],
  Arabic: [
    "Amr Diab", "Nancy Ajram", "Fairuz", "Mohamed Hamaki", "Sherine",
    "Elissa", "Ragheb Alama", "Tamer Hosny", "Wael Kfoury", "Assala",
    "Haifa Wehbe", "Carole Samaha", "Najwa Karam", "George Wassouf", "Kadim Al Sahir",
    "Mohamed Mounir", "Cairokee", "Angham", "Latifa", "Samira Said",
    "Abdel Halim Hafez", "Umm Kulthum", "Wadih El Safi", "Fares Karam", "Melhem Zein",
    "Julia Boutros", "Majida El Roumi", "Marcel Khalife", "Ramy Sabry", "Hamza Namira",
  ],
  Japanese: [
    "YOASOBI", "Official HIGE DANdism", "Ado", "King Gnu", "Kenshi Yonezu",
    "Fujii Kaze", "RADWIMPS", "ONE OK ROCK", "Mrs. GREEN APPLE", "Yorushika",
    "Eve", "Vaundy", "amazarashi", "Reol", "Aimer",
    "Back Number", "KANA-BOON", "Sakanaction", "SEKAI NO OWARI", "Bump of Chicken",
    "LiSA", "Eir Aoi", "Nana Mizuki", "Ayumi Hamasaki",
    "Arashi", "Snow Man", "SixTONES", "Naniwa Danshi", "King & Prince",
    "Hikaru Utada", "Perfume", "Capsule", "Kyary Pamyu Pamyu", "Babymetal",
  ],
  French: [
    "Stromae", "Aya Nakamura", "Jul", "Ninho", "PNL",
    "Gazo", "Dadju", "Gims", "Indila", "Soprano",
    "Nekfeu", "Orelsan", "Angèle", "Christine and the Queens", "Zaz",
    "Maitre Gims", "Kalash", "Booba", "La Fouine", "Rohff",
    "Louane", "Vitaa", "Slimane", "Jenifer", "Patrick Bruel",
    "Sexion d'Assaut", "Lefa", "Timal", "Sofiane",
  ],
  Portuguese: [
    "Anitta", "Luisa Sonza", "IZA", "MC Pedrinho", "Luan Santana",
    "Wesley Safadão", "Xand Avião", "Zé Neto", "Claudinho", "Jão",
    "Marília Mendonça", "Jorge & Mateus", "Ferrugem", "Dennis DJ", "Kevinho",
    "Pabllo Vittar", "Pocah", "Natti Natasha",
    "Seu Jorge", "Titãs", "Charlie Brown Jr.", "Legião Urbana", "Raul Seixas",
    "Ivete Sangalo", "Djavan", "Roberto Carlos", "Caetano Veloso", "Gilberto Gil",
  ],
  Tamil: [
    "Anirudh Ravichander", "Sid Sriram", "A.R. Rahman", "Ilaiyaraaja", "SP Balasubrahmanyam",
    "Harris Jayaraj", "Yuvan Shankar Raja", "D Imman", "Santhosh Narayanan",
    "Tippu", "Vijay", "Suriya", "Dhanush", "Simbu", "Vishal",
    "Vikram", "Karthi", "Jayam Ravi", "Arya", "Vishal Krishna",
  ],
  Telugu: [
    "Thaman S", "Sid Sriram", "Devi Sri Prasad", "MM Keeravani",
    "SP Balasubrahmanyam", "S P Sailaja", "Shreya Ghoshal", "Chinmayi", "KK",
    "Ram Miriyala", "Geetha Madhuri", "Mangli",
    "Allu Arjun", "Mahesh Babu", "Prabhas", "Jr NTR", "Ram Charan",
    "Pawan Kalyan", "Nagarjuna", "Chiranjeevi", "Balakrishna", "Venkatesh",
  ],
  Bengali: [
    "Anupam Roy", "Rupam Islam", "Shreya Ghoshal", "Rabindranath Tagore", "Kishore Kumar",
    "Mohammed Rafi", "Lata Mangeshkar", "Asha Bhosle", "SD Burman", "Hemanta Mukherjee",
    "Manna Dey", "Sandhya Mukherjee", "Arijit Singh", "Shalmali Kholgade", "Neeti Mohan",
    "Jeet Gannguli", "Papon", "Bhoomi", "Cactus", "Nagarbagan",
    "Fossils", "Locket", "Antara Mitra", "Ishan Mitra",
  ],
  Marathi: [
    "Ajay-Atul", "Shankar Mahadevan", "Avinash Vishwajeet", "Swaroop Raj", "Avadhoot Gupte",
    "Anand Shinde", "Asha Bhosle", "Lata Mangeshkar", "Suresh Wadkar", "Shujaat Khan",
    "Shalmali Kholgade", "Siddharth Mahadevan", "Vaishali Samant", "Devaki Pandit", "Rahul Deshpande",
    "Samarth Ghorpade", "Vaibhav Tatwawadi", "Ankush Chaudhari", "Sachin Khedekar", "Nana Patekar",
    "Kshitij Patwardhan", "Hrishikesh Ranade", "Rajesh Shirwalkar", "Swapnil Bandodkar", "Md Irfan",
  ],
  Gujarati: [
    "Kedar Pandit", "Geeta Rabari", "Kirtidan Gadhvi", "Bhikudan Gadhvi",
    "Kinjal Dave", "Preet Joti", "Aarti Teli", "Jigardan Gadhvi", "Maulik Desai",
    "Rajal Barot", "Bhoomi Trivedi",
  ],
  Kannada: [
    "Raghu Dixit", "Sonu Nigam", "Anuradha Paudwal", "Vani Harikrishna", "SP Balasubrahmanyam",
    "Shreya Ghoshal", "Chinmayi", "KK", "Hamsalekha", "Rajesh Krishnan",
    "Udit Narayan", "Sujatha Mohan", "Shankar Mahadevan", "Tippu", "Chetan",
    "Yash", "Puneeth Rajkumar", "Sudeep", "Darshan", "Upendra",
  ],
  Malayalam: [
    "Vineeth Sreenivasan", "Sid Sriram", "KS Chithra", "MG Sreekumar", "Shreya Ghoshal",
    "Chinmayi", "KK", "SP Balasubrahmanyam", "Hariharan", "Sujatha Mohan",
    "Rimi Tomy", "Najim Arshad", "Vineeth", "Manjari", "Shweta Mohan",
    "Mohanlal", "Mammootty", "Prithviraj", "Fahadh Faasil", "Dulquer Salmaan",
    "Nivin Pauly", "Tovino Thomas", "Asif Ali", "Jayasurya", "Kunchacko Boban",
  ],
  Bhojpuri: [
    "Pawan Singh", "Khesari Lal Yadav", "Nirahua", "Mohan Singh", "Ritesh Pandey",
    "Pravesh Lal Yadav", "Dinesh Lal Yadav", "Amarjeet Shukla", "Golu Gola", "Gunjan Pant",
    "Shreya Ghoshal", "Arijit Singh", "Udit Narayan", "Kumar Sanu", "Alka Yagnik",
    "Kajal Raghwani", "Amrapali Dubey", "Aamrapali Dubey", "Rani Chatterjee", "Monalisa",
  ],
  Turkish: [
    "Tarkan", "Sezen Aksu", "Zara", "Hadise", "Mabel Matiz",
    "Manga", "Sertab Erener", "Murat Boz", "Emre Aydın", "Duman",
    "Teoman", "Mor ve Ötesi", "Semicenk", "Burak Doğan", "Zeynep Bastık",
  ],
};

const stepVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 60 : -60, scale: 0.98 }),
  center: { opacity: 1, x: 0, scale: 1 },
  exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -60 : 60, scale: 0.98 }),
};

export default function Onboarding({ authUser, onComplete }: OnboardingProps) {
  const authFirstName = authUser?.firstName ?? "";
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState(1);
  const [name, setName] = useState(authFirstName);
  const [selectedLangs, setSelectedLangs] = useState<string[]>([]);
  const [selectedArtists, setSelectedArtists] = useState<string[]>([]);
  const [artistSearch, setArtistSearch] = useState("");
  const [finishing, setFinishing] = useState(false);

  const go = (next: 1 | 2 | 3) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const toggleLang = (id: string) =>
    setSelectedLangs(prev => prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]);

  const toggleArtist = (a: string) =>
    setSelectedArtists(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);

  const availableArtists = Array.from(new Set(
    selectedLangs.flatMap(l => ARTISTS_BY_LANG[l] ?? [])
  ));

  const ARTIST_GENRES: Record<string, string> = {
    // Punjabi
    "Diljit Dosanjh": "Punjabi", "Karan Aujla": "Punjabi", "AP Dhillon": "Punjabi", "Sidhu Moosewala": "Punjabi", "Shubh": "Punjabi",
    "Guru Randhawa": "Punjabi", "Hardy Sandhu": "Punjabi", "Imran Khan": "Punjabi", "Jazzy B": "Punjabi", "Bohemia": "Punjabi",
    "Amrit Maan": "Punjabi", "Babbal Rai": "Punjabi", "Mankirt Aulakh": "Punjabi", "Ninja": "Punjabi", "Sharry Maan": "Punjabi",
    "Jordan Sandhu": "Punjabi", "Garry Sandhu": "Punjabi", "Parmish Verma": "Punjabi", "Satinder Sartaaj": "Punjabi", "Harbhajan Mann": "Punjabi",
    "Gurdas Maan": "Punjabi", "Hans Raj Hans": "Punjabi", "Jass Manak": "Punjabi", "Rajvir Jawanda": "Punjabi", "Varinder Brar": "Punjabi",
    "R Nait": "Punjabi", "Harnoor": "Punjabi", "Gippy Grewal": "Punjabi", "Ranjit Bawa": "Punjabi", "Kaur B": "Punjabi",
    "Wazir Patar": "Punjabi", "Tarsem Jassar": "Punjabi", "Sukh-E Musical Doctorz": "Punjabi", "Deep Money": "Punjabi", "Akhil": "Punjabi",
    "Sukha": "Punjabi", "Kaka": "Punjabi", "Karan Randhawa": "Punjabi", "Ammy Virk": "Punjabi", "Bilal Saeed": "Punjabi",
    "Jass Bajwa": "Punjabi", "Nijjar": "Punjabi", "Himmat Sandhu": "Punjabi", "Gurnam Bhullar": "Punjabi", "Dilpreet Dhillon": "Punjabi",
    // Hindi
    "Arijit Singh": "Bollywood", "Shreya Ghoshal": "Bollywood", "Jubin Nautiyal": "Bollywood", "Neha Kakkar": "Bollywood", "Armaan Malik": "Bollywood",
    "Atif Aslam": "Bollywood", "Sonu Nigam": "Bollywood", "Alka Yagnik": "Bollywood", "Udit Narayan": "Bollywood", "Kumar Sanu": "Bollywood",
    "Lata Mangeshkar": "Bollywood", "Mohammed Rafi": "Bollywood", "Kishore Kumar": "Bollywood", "A.R. Rahman": "Bollywood", "Vishal Shekhar": "Bollywood",
    "Pritam": "Bollywood", "Shankar Ehsaan Loy": "Bollywood", "Sunidhi Chauhan": "Bollywood", "KK": "Bollywood", "Shaan": "Bollywood",
    "Darshan Raval": "Bollywood", "B Praak": "Bollywood", "Tulsi Kumar": "Bollywood", "Dhvani Bhanushali": "Bollywood", "Sachet-Parampara": "Bollywood",
    "Honey Singh": "Hip-Hop", "Badshah": "Hip-Hop", "Raftaar": "Hip-Hop", "Emiway Bantai": "Hip-Hop", "DIVINE": "Hip-Hop",
    "Raja Kumari": "Hip-Hop", "Stebin Ben": "Bollywood", "Yasser Desai": "Bollywood", "Palak Muchhal": "Bollywood", "Monali Thakur": "Bollywood",
    "Antara Mitra": "Bollywood", "Jonita Gandhi": "Bollywood", "Amit Mishra": "Bollywood", "Vishal Dadlani": "Bollywood", "Sukhwinder Singh": "Bollywood",
    // English
    "Taylor Swift": "Pop", "Drake": "Hip-Hop", "The Weeknd": "R&B", "Billie Eilish": "Pop", "Ariana Grande": "Pop",
    "Post Malone": "Hip-Hop", "Dua Lipa": "Pop", "Bruno Mars": "Pop", "Harry Styles": "Pop", "Ed Sheeran": "Pop",
    "Kendrick Lamar": "Hip-Hop", "SZA": "R&B", "Olivia Rodrigo": "Pop", "Travis Scott": "Hip-Hop",
    "Beyoncé": "R&B", "Rihanna": "Pop", "Eminem": "Hip-Hop", "Justin Bieber": "Pop", "Lady Gaga": "Pop",
    "Coldplay": "Rock", "Adele": "Pop", "Sam Smith": "Pop", "Charlie Puth": "Pop", "Shawn Mendes": "Pop",
    "Doja Cat": "Pop", "Megan Thee Stallion": "Hip-Hop", "Lil Baby": "Hip-Hop", "Lil Durk": "Hip-Hop", "Gunna": "Hip-Hop",
    "Jack Harlow": "Hip-Hop", "Lizzo": "Pop", "Steve Lacy": "R&B", "Metro Boomin": "Hip-Hop",
    "Lil Uzi Vert": "Hip-Hop", "Playboi Carti": "Hip-Hop", "Young Thug": "Hip-Hop", "Future": "Hip-Hop", "21 Savage": "Hip-Hop",
    "Lana Del Rey": "Pop", "Frank Ocean": "R&B", "Daniel Caesar": "R&B", "Giveon": "R&B",
    "Tame Impala": "Rock", "Arctic Monkeys": "Rock", "The 1975": "Rock", "Radiohead": "Rock", "Green Day": "Rock",
    // Korean
    "BTS": "K-Pop", "BLACKPINK": "K-Pop", "Stray Kids": "K-Pop", "TWICE": "K-Pop", "aespa": "K-Pop",
    "IVE": "K-Pop", "NCT 127": "K-Pop", "NewJeans": "K-Pop", "ENHYPEN": "K-Pop", "EXO": "K-Pop",
    "SEVENTEEN": "K-Pop", "MONSTA X": "K-Pop", "GOT7": "K-Pop", "SHINee": "K-Pop", "Girls' Generation": "K-Pop",
    "IU": "K-Pop", "Zico": "Hip-Hop", "G-Dragon": "K-Pop", "CL": "K-Pop", "Taeyang": "K-Pop",
    "Tomorrow X Together": "K-Pop", "LE SSERAFIM": "K-Pop", "NMIXX": "K-Pop", "STAYC": "K-Pop", "ITZY": "K-Pop",
    "Red Velvet": "K-Pop", "BTOB": "K-Pop", "WINNER": "K-Pop", "iKON": "K-Pop", "Block B": "K-Pop",
    "PSY": "K-Pop", "Rain": "K-Pop", "BoA": "K-Pop", "TVXQ": "K-Pop", "Super Junior": "K-Pop",
    "BIBI": "K-Pop", "Dean": "R&B", "Crush": "R&B", "Zion.T": "R&B", "Jay Park": "Hip-Hop",
    // Spanish
    "Bad Bunny": "Reggaeton", "J Balvin": "Reggaeton", "Maluma": "Reggaeton", "Shakira": "Pop", "Karol G": "Reggaeton",
    "Ozuna": "Reggaeton", "Rauw Alejandro": "Reggaeton", "Daddy Yankee": "Reggaeton", "Becky G": "Pop", "Nicki Nicole": "Hip-Hop",
    "Anuel AA": "Reggaeton", "Myke Towers": "Reggaeton", "Farruko": "Reggaeton", "Jhay Cortez": "Reggaeton", "Sech": "Reggaeton",
    "Luis Fonsi": "Pop", "Marc Anthony": "Salsa", "Enrique Iglesias": "Pop", "Ricky Martin": "Pop", "Camilo": "Pop",
    "Peso Pluma": "Regional", "Natanael Cano": "Regional", "Eslabon Armado": "Regional", "Grupo Frontera": "Regional", "Christian Nodal": "Regional",
    "Rosalía": "Pop", "Aitana": "Pop", "C. Tangana": "Hip-Hop", "Miguel Bosé": "Pop", "Alejandro Sanz": "Pop",
    "Pitbull": "Pop", "Wisin": "Reggaeton", "Yandel": "Reggaeton", "Nicky Jam": "Reggaeton", "Prince Royce": "Pop",
    // Arabic
    "Amr Diab": "Arabic", "Nancy Ajram": "Arabic", "Fairuz": "Arabic", "Mohamed Hamaki": "Arabic", "Sherine": "Arabic",
    "Elissa": "Arabic", "Ragheb Alama": "Arabic", "Tamer Hosny": "Arabic", "Wael Kfoury": "Arabic", "Assala": "Arabic",
    "Haifa Wehbe": "Arabic", "Carole Samaha": "Arabic", "Najwa Karam": "Arabic", "George Wassouf": "Arabic", "Kadim Al Sahir": "Arabic",
    "Mohamed Mounir": "Arabic", "Cairokee": "Arabic", "Angham": "Arabic", "Latifa": "Arabic", "Samira Said": "Arabic",
    "Abdel Halim Hafez": "Arabic", "Umm Kulthum": "Arabic", "Wadih El Safi": "Arabic", "Fares Karam": "Arabic", "Melhem Zein": "Arabic",
    "Julia Boutros": "Arabic", "Majida El Roumi": "Arabic", "Marcel Khalife": "Arabic", "Ramy Sabry": "Arabic", "Hamza Namira": "Arabic",
    // Japanese
    "YOASOBI": "J-Pop", "Official HIGE DANdism": "J-Rock", "Ado": "J-Pop", "King Gnu": "J-Rock", "Kenshi Yonezu": "J-Pop",
    "Fujii Kaze": "J-Pop", "RADWIMPS": "J-Rock", "ONE OK ROCK": "J-Rock", "Mrs. GREEN APPLE": "J-Pop", "Yorushika": "J-Rock",
    "Eve": "J-Pop", "Vaundy": "J-Pop", "amazarashi": "J-Rock", "Reol": "J-Pop", "Aimer": "J-Pop",
    "Back Number": "J-Rock", "KANA-BOON": "J-Rock", "Sakanaction": "J-Pop", "SEKAI NO OWARI": "J-Pop", "Bump of Chicken": "J-Rock",
    "LiSA": "J-Pop", "Eir Aoi": "J-Pop", "Nana Mizuki": "J-Pop", "Ayumi Hamasaki": "J-Pop",
    "Arashi": "J-Pop", "Snow Man": "J-Pop", "SixTONES": "J-Pop", "Naniwa Danshi": "J-Pop", "King & Prince": "J-Pop",
    "Hikaru Utada": "J-Pop", "Perfume": "J-Pop", "Capsule": "J-Pop", "Kyary Pamyu Pamyu": "J-Pop", "Babymetal": "J-Metal",
    // French
    "Stromae": "Electronic", "Aya Nakamura": "Afrobeats", "Jul": "Hip-Hop", "Ninho": "Hip-Hop", "PNL": "Hip-Hop",
    "Gazo": "Hip-Hop", "Dadju": "Pop", "Gims": "Pop", "Indila": "Pop", "Soprano": "Hip-Hop",
    "Nekfeu": "Hip-Hop", "Orelsan": "Hip-Hop", "Angèle": "Pop", "Christine and the Queens": "Pop", "Zaz": "Pop",
    "Maitre Gims": "Pop", "Kalash": "Hip-Hop", "Booba": "Hip-Hop", "La Fouine": "Hip-Hop", "Rohff": "Hip-Hop",
    "Louane": "Pop", "Vitaa": "Pop", "Slimane": "Pop", "Jenifer": "Pop", "Patrick Bruel": "Pop",
    "Sexion d'Assaut": "Hip-Hop", "Lefa": "Hip-Hop", "Timal": "Hip-Hop", "Sofiane": "Hip-Hop",
    // Portuguese
    "Anitta": "Pop", "Luisa Sonza": "Pop", "IZA": "Pop", "MC Pedrinho": "Funk", "Luan Santana": "Sertanejo",
    "Wesley Safadão": "Forró", "Xand Avião": "Sertanejo", "Zé Neto": "Sertanejo", "Claudinho": "Funk", "Jão": "Pop",
    "Marília Mendonça": "Sertanejo", "Jorge & Mateus": "Sertanejo", "Ferrugem": "Pop", "Dennis DJ": "Funk", "Kevinho": "Funk",
    "Pabllo Vittar": "Pop", "Pocah": "Pop", "Natti Natasha": "Pop",
    "Seu Jorge": "Pop", "Titãs": "Rock", "Charlie Brown Jr.": "Rock", "Legião Urbana": "Rock", "Raul Seixas": "Rock",
    "Ivete Sangalo": "Pop", "Djavan": "Pop", "Roberto Carlos": "Pop", "Caetano Veloso": "Pop", "Gilberto Gil": "Pop",
    // Tamil
    "Anirudh Ravichander": "Tamil", "Sid Sriram": "Tamil", "Ilaiyaraaja": "Tamil", "SP Balasubrahmanyam": "Tamil",
    "Harris Jayaraj": "Tamil", "Yuvan Shankar Raja": "Tamil", "D Imman": "Tamil", "Santhosh Narayanan": "Tamil",
    "Tippu": "Tamil", "Vijay": "Tamil", "Suriya": "Tamil", "Dhanush": "Tamil", "Simbu": "Tamil", "Vishal": "Tamil",
    "Vikram": "Tamil", "Karthi": "Tamil", "Jayam Ravi": "Tamil", "Arya": "Tamil", "Vishal Krishna": "Tamil",
    // Telugu
    "Thaman S": "Telugu", "Devi Sri Prasad": "Telugu", "MM Keeravani": "Telugu",
    "S P Sailaja": "Telugu", "Ram Miriyala": "Telugu", "Geetha Madhuri": "Telugu", "Mangli": "Telugu",
    "Allu Arjun": "Telugu", "Mahesh Babu": "Telugu", "Prabhas": "Telugu", "Jr NTR": "Telugu", "Ram Charan": "Telugu",
    "Pawan Kalyan": "Telugu", "Nagarjuna": "Telugu", "Chiranjeevi": "Telugu", "Balakrishna": "Telugu", "Venkatesh": "Telugu",
    // Bengali
    "Anupam Roy": "Bengali", "Rupam Islam": "Bengali", "Rabindranath Tagore": "Bengali",
    "SD Burman": "Bengali", "Hemanta Mukherjee": "Bengali", "Manna Dey": "Bengali", "Sandhya Mukherjee": "Bengali",
    "Jeet Gannguli": "Bengali", "Papon": "Bollywood", "Bhoomi": "Bengali", "Cactus": "Bengali",
    "Nagarbagan": "Bengali", "Fossils": "Bengali", "Locket": "Bengali", "Ishan Mitra": "Bengali",
    // Marathi
    "Ajay-Atul": "Marathi", "Shankar Mahadevan": "Marathi", "Avinash Vishwajeet": "Marathi", "Swaroop Raj": "Marathi", "Avadhoot Gupte": "Marathi",
    "Anand Shinde": "Marathi", "Suresh Wadkar": "Marathi", "Shujaat Khan": "Marathi",
    "Shalmali Kholgade": "Marathi", "Siddharth Mahadevan": "Marathi", "Vaishali Samant": "Marathi", "Devaki Pandit": "Marathi", "Rahul Deshpande": "Marathi",
    "Samarth Ghorpade": "Marathi", "Vaibhav Tatwawadi": "Marathi", "Ankush Chaudhari": "Marathi", "Sachin Khedekar": "Marathi", "Nana Patekar": "Marathi",
    "Kshitij Patwardhan": "Marathi", "Hrishikesh Ranade": "Marathi", "Rajesh Shirwalkar": "Marathi", "Swapnil Bandodkar": "Marathi", "Md Irfan": "Marathi",
    // Gujarati
    "Kedar Pandit": "Gujarati", "Geeta Rabari": "Gujarati", "Kirtidan Gadhvi": "Gujarati", "Bhikudan Gadhvi": "Gujarati",
    "Kinjal Dave": "Gujarati", "Preet Joti": "Gujarati", "Aarti Teli": "Gujarati", "Jigardan Gadhvi": "Gujarati", "Maulik Desai": "Gujarati",
    "Rajal Barot": "Gujarati", "Bhoomi Trivedi": "Gujarati",
    // Kannada
    "Raghu Dixit": "Kannada", "Anuradha Paudwal": "Kannada", "Vani Harikrishna": "Kannada",
    "Hamsalekha": "Kannada", "Rajesh Krishnan": "Kannada", "Chetan": "Kannada",
    "Yash": "Kannada", "Puneeth Rajkumar": "Kannada", "Sudeep": "Kannada", "Darshan": "Kannada", "Upendra": "Kannada",
    "Kichcha Sudeep": "Kannada", "Ganesh": "Kannada", "Duniya Vijay": "Kannada", "Ravichandran": "Kannada", "Ambarish": "Kannada",
    // Malayalam
    "Vineeth Sreenivasan": "Malayalam", "KS Chithra": "Malayalam", "MG Sreekumar": "Malayalam",
    "Hariharan": "Malayalam", "Sujatha Mohan": "Malayalam", "Rimi Tomy": "Malayalam", "Najim Arshad": "Malayalam",
    "Vineeth": "Malayalam", "Manjari": "Malayalam", "Shweta Mohan": "Malayalam",
    "Mohanlal": "Malayalam", "Mammootty": "Malayalam", "Prithviraj": "Malayalam", "Fahadh Faasil": "Malayalam", "Dulquer Salmaan": "Malayalam",
    "Nivin Pauly": "Malayalam", "Tovino Thomas": "Malayalam", "Asif Ali": "Malayalam", "Jayasurya": "Malayalam", "Kunchacko Boban": "Malayalam",
    // Bhojpuri
    "Pawan Singh": "Bhojpuri", "Khesari Lal Yadav": "Bhojpuri", "Nirahua": "Bhojpuri", "Mohan Singh": "Bhojpuri", "Ritesh Pandey": "Bhojpuri",
    "Pravesh Lal Yadav": "Bhojpuri", "Dinesh Lal Yadav": "Bhojpuri", "Amarjeet Shukla": "Bhojpuri", "Golu Gola": "Bhojpuri", "Gunjan Pant": "Bhojpuri",
    "Kajal Raghwani": "Bhojpuri", "Amrapali Dubey": "Bhojpuri", "Aamrapali Dubey": "Bhojpuri", "Rani Chatterjee": "Bhojpuri", "Monalisa": "Bhojpuri",
    // Turkish
    "Tarkan": "Turkish", "Sezen Aksu": "Turkish", "Zara": "Turkish", "Hadise": "Turkish", "Mabel Matiz": "Turkish",
    "Manga": "Turkish", "Sertab Erener": "Turkish", "Murat Boz": "Turkish", "Emre Aydın": "Turkish", "Duman": "Turkish",
    "Teoman": "Turkish", "Mor ve Ötesi": "Turkish", "Semicenk": "Turkish", "Burak Doğan": "Turkish", "Zeynep Bastık": "Turkish",
  };

  // All known artists from all sources
  const allKnownArtists = useMemo(() => {
    const fromLangs = Object.values(ARTISTS_BY_LANG).flat();
    const fromGenres = Object.keys(ARTIST_GENRES);
    return [...new Set([...fromLangs, ...fromGenres])];
  }, []);

  const filteredArtists = artistSearch
    ? (() => {
        const q = artistSearch.toLowerCase();
        const matched = allKnownArtists.filter(a => a.toLowerCase().includes(q));
        // If search doesn't match any known artist, offer to add it as custom
        if (matched.length === 0 && artistSearch.trim().length > 0) {
          return [artistSearch.trim()];
        }
        return matched;
      })()
    : availableArtists;

  const finish = async () => {
    const prefs = {
      name: name.trim() || authFirstName || "Listener",
      languages: selectedLangs,
      genres: [],
      artists: selectedArtists,
      onboarded: true,
    };
    savePrefs(prefs);
    // Persist onboarded state to Supabase user metadata so it survives across sessions
    await supabase.auth.updateUser({ data: { onboarded: true, preferences: prefs } });
    setFinishing(true);
    // Brief transition, then call parent to switch to home
    setTimeout(() => onComplete(), 1800);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row relative bg-background">

      {/* ── Welcome animation overlay ─────────────────────────────── */}
      <AnimatePresence>
        {finishing && (
          <motion.div
            key="welcome-overlay"
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ background: "hsl(0 0% 5%)" }}
          >
            {/* Spinning record */}
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, rotate: 360 }}
              transition={{ duration: 1.2, ease: "easeOut", rotate: { duration: 1.2, ease: "linear" } }}
              className="relative w-28 h-28"
            >
              <div className="absolute inset-0 rounded-full shadow-2xl shadow-primary/40"
                style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }} />
              <div className="absolute inset-[20%] rounded-full bg-[#0a0a0a] border border-white/10 shadow-inner" />
              <div className="absolute inset-[42%] rounded-full bg-primary shadow-sm" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className="text-center"
            >
              <h2 className="text-3xl font-black tracking-tighter mb-2"
                style={{ background: "linear-gradient(90deg, hsl(35 92% 65%) 0%, hsl(20 85% 72%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                vynyl
              </h2>
              <p className="text-muted-foreground text-base">Your music is ready</p>
            </motion.div>

            {/* Pulsing dots */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
              className="flex items-center gap-1.5"
            >
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-primary"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar (desktop only) */}
      <div className="hidden lg:flex flex-col justify-between w-[380px] xl:w-[420px] flex-shrink-0 p-10 border-r border-white/6 relative overflow-hidden bg-sidebar">
        <div className="absolute top-0 left-0 w-full h-[400px] pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 30% -10%, hsl(35 92% 52% / 0.12) 0%, transparent 65%)" }} />

        <div className="flex items-center gap-2.5 relative">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
            <Disc3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-black text-2xl tracking-tighter leading-none"
              style={{ background: "linear-gradient(90deg, hsl(35 92% 65%) 0%, hsl(20 85% 72%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              vynyl
            </span>
            <div className="text-[9px] text-muted-foreground/30 tracking-[0.2em] uppercase leading-none mt-0.5">music</div>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center gap-6 py-10 relative">
          {[
            { n: 1, icon: Sparkles, title: "Your name", sub: "How we'll address you" },
            { n: 2, icon: Globe, title: "Languages", sub: "Music in your tongue" },
            { n: 3, icon: Mic2, title: "Artists", sub: "Who you vibe with" },
          ].map(s => (
            <div key={s.n} className={cn(
              "flex items-center gap-4 transition-all duration-300",
              step === s.n ? "opacity-100" : step > s.n ? "opacity-50" : "opacity-25"
            )}>
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300",
                step === s.n
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                  : step > s.n
                    ? "bg-primary/20 text-primary border border-primary/20"
                    : "bg-white/5 text-muted-foreground border border-white/8"
              )}>
                {step > s.n
                  ? <Check className="w-4 h-4" />
                  : <s.icon className="w-4 h-4" />}
              </div>
              <div>
                <p className={cn("text-sm font-bold leading-tight", step === s.n ? "text-foreground" : "text-muted-foreground")}>{s.title}</p>
                <p className="text-xs text-muted-foreground/50 mt-0.5">{s.sub}</p>
              </div>
              {step === s.n && (
                <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                  className="flex-1 h-px bg-primary/30 origin-left" />
              )}
            </div>
          ))}
        </div>

        {authUser && (
          <div className="flex items-center gap-3 p-3 rounded-2xl border border-white/6 relative"
            style={{ background: "rgba(255,255,255,0.025)" }}>
            {authUser.profileImageUrl ? (
              <img src={authUser.profileImageUrl} className="w-9 h-9 rounded-full object-cover flex-shrink-0" alt="You" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-sm font-bold text-primary">{(authUser.firstName ?? authUser.email ?? "U")[0].toUpperCase()}</span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground truncate">
                {authUser.firstName && authUser.lastName
                  ? `${authUser.firstName} ${authUser.lastName}`
                  : authUser.email ?? "Signed in"}
              </p>
              <p className="text-xs text-muted-foreground/50 truncate">{authUser.email ?? ""}</p>
            </div>
            <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-h-[100dvh] lg:min-h-0">
        {/* Mobile header */}
        <div className="flex lg:hidden items-center justify-between px-5 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)" }}>
              <Disc3 className="w-4 h-4 text-white" />
            </div>
            <span className="font-black text-lg tracking-tighter"
              style={{ background: "linear-gradient(90deg, hsl(35 92% 65%) 0%, hsl(20 85% 72%) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              vynyl
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map(s => (
              <div key={s} className={cn(
                "rounded-full transition-all duration-300",
                step === s ? "w-5 h-1.5 bg-primary" : step > s ? "w-1.5 h-1.5 bg-primary/40" : "w-1.5 h-1.5 bg-white/15"
              )} />
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12 overflow-hidden">
          <div className="w-full max-w-xl lg:max-w-2xl">
            <AnimatePresence mode="wait" custom={direction}>

              {/* STEP 1 — Name */}
              {step === 1 && (
                <motion.div key="s1" custom={direction} variants={stepVariants}
                  initial="enter" animate="center" exit="exit"
                  transition={{ duration: 0.3, ease: [0.25, 0.4, 0.25, 1] }}>

                  <div className="mb-8">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-2xl shadow-primary/20"
                      style={{ background: "linear-gradient(135deg, hsl(35 92% 52% / 0.2) 0%, hsl(35 92% 52% / 0.05) 100%)", border: "1px solid hsl(35 92% 52% / 0.2)" }}>
                      <Sparkles className="w-7 h-7 text-primary" />
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2.5 text-foreground leading-tight">
                      Welcome to vynyl
                    </h1>
                    <p className="text-muted-foreground text-base leading-relaxed">
                      Let's personalise your music experience. First up — what should we call you?
                    </p>
                  </div>

                  <div className="space-y-3 mb-8">
                    <label className="block text-sm font-semibold text-muted-foreground/80">
                      Your name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && go(2)}
                      placeholder={authFirstName || "e.g. Alex"}
                      maxLength={30}
                      autoFocus
                      className="w-full px-5 py-4 rounded-2xl text-foreground placeholder:text-muted-foreground/30 text-xl font-bold focus:outline-none transition-all border"
                      style={{
                        background: "rgba(255,255,255,0.04)",
                        borderColor: "rgba(255,255,255,0.1)",
                      }}
                      onFocus={e => { e.currentTarget.style.borderColor = "hsl(35 92% 52% / 0.5)"; e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
                      onBlur={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                    />
                    {authFirstName && name !== authFirstName && (
                      <button onClick={() => setName(authFirstName)}
                        className="text-xs text-primary/70 hover:text-primary transition-colors">
                        Use "{authFirstName}" from your account
                      </button>
                    )}
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => go(2)}
                    className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-2xl shadow-primary/20 hover:opacity-90 transition-all"
                    style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
                  >
                    Continue <ChevronRight className="w-4 h-4" />
                  </motion.button>

                  <p className="text-center text-xs text-muted-foreground/30 mt-4">You can change this anytime in your profile</p>
                </motion.div>
              )}

              {/* STEP 2 — Languages */}
              {step === 2 && (
                <motion.div key="s2" custom={direction} variants={stepVariants}
                  initial="enter" animate="center" exit="exit"
                  transition={{ duration: 0.3, ease: [0.25, 0.4, 0.25, 1] }}>

                  <div className="mb-6">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-2xl shadow-sky-500/15"
                      style={{ background: "rgba(14, 165, 233, 0.12)", border: "1px solid rgba(14, 165, 233, 0.2)" }}>
                      <Globe className="w-7 h-7" style={{ color: "#0ea5e9" }} />
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2.5 text-foreground leading-tight">
                      What languages do you listen in?
                    </h2>
                    <p className="text-muted-foreground text-base">
                      Pick one or more — your home feed will be personalised for you.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 mb-6 max-h-[44vh] lg:max-h-[400px] overflow-y-auto pr-1"
                    style={{ scrollbarWidth: "thin" }}>
                    {LANGUAGES.map((lang, idx) => {
                      const sel = selectedLangs.includes(lang.id);
                      const artistCount = (ARTISTS_BY_LANG[lang.id] ?? []).length;
                      const isPopular = idx < 6;
                      return (
                        <motion.button
                          key={lang.id}
                          whileTap={{ scale: 0.97 }}
                          whileHover={{ scale: 1.02 }}
                          onClick={() => toggleLang(lang.id)}
                          className={cn(
                            "relative flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all duration-200 overflow-hidden",
                            sel
                              ? "border-sky-500/50 bg-sky-500/10 shadow-lg shadow-sky-500/10"
                              : "border-white/8 bg-white/3 hover:border-white/15 hover:bg-white/5"
                          )}
                        >
                          {isPopular && !sel && (
                            <div className="absolute top-0 right-0">
                              <div className="text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-bl-lg bg-primary/90 text-white">Hot</div>
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className={cn("font-bold text-sm leading-tight", sel ? "text-sky-400" : "text-foreground")}>{lang.label}</div>
                            <div className="text-[10px] text-muted-foreground/40 mt-0.5">{artistCount} artists</div>
                          </div>
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                            sel ? "bg-sky-500 shadow-sm" : "border border-white/15"
                          )}>
                            {sel && <Check className="w-3 h-3 text-white" />}
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  {selectedLangs.length > 0 && (
                    <p className="text-center text-xs text-sky-400/70 mb-4 font-medium">
                      {selectedLangs.length} language{selectedLangs.length !== 1 ? "s" : ""} selected
                    </p>
                  )}

                  <div className="flex gap-3">
                    <button onClick={() => go(1)}
                      className="flex items-center gap-1.5 px-5 py-4 rounded-2xl border border-white/10 text-muted-foreground font-bold hover:text-foreground hover:border-white/20 transition-all flex-shrink-0">
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => go(3)}
                      className="flex-1 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-2xl shadow-primary/20 hover:opacity-90 transition-all"
                      style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
                    >
                      {selectedLangs.length > 0 ? `Continue with ${selectedLangs.length} language${selectedLangs.length !== 1 ? "s" : ""}` : "Skip for now"} <ChevronRight className="w-4 h-4" />
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {/* STEP 3 — Artists */}
              {step === 3 && (
                <motion.div key="s3" custom={direction} variants={stepVariants}
                  initial="enter" animate="center" exit="exit"
                  transition={{ duration: 0.3, ease: [0.25, 0.4, 0.25, 1] }}>

                  <div className="mb-6">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-2xl shadow-violet-500/15"
                      style={{ background: "rgba(139, 92, 246, 0.12)", border: "1px solid rgba(139, 92, 246, 0.2)" }}>
                      <Mic2 className="w-7 h-7" style={{ color: "#8b5cf6" }} />
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-2.5 text-foreground leading-tight">
                      Pick your favourite artists
                    </h2>
                    <p className="text-muted-foreground text-base">
                      {availableArtists.length > 0
                        ? "Tap any artists you love — we'll tailor your entire feed around them."
                        : "Go back and pick some languages to see artist suggestions."}
                    </p>
                  </div>

                  {availableArtists.length > 0 && (
                    <div className="relative mb-4">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40" />
                      <input
                        type="text"
                        value={artistSearch}
                        onChange={e => setArtistSearch(e.target.value)}
                        placeholder="Search artists..."
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/10 bg-white/[0.03] text-foreground placeholder:text-muted-foreground/30 text-sm focus:outline-none focus:border-violet-500/50 focus:bg-white/[0.05] transition-all"
                      />
                    </div>
                  )}

                  {availableArtists.length > 0 ? (
                    <div className="max-h-[36vh] lg:max-h-[320px] overflow-y-auto pr-1 space-y-5"
                      style={{ scrollbarWidth: "thin" }}>
                      {artistSearch ? (
                        // Search mode: flat grid
                        <div className="grid grid-cols-2 gap-2">
                          {filteredArtists.map(artist => {
                            const sel = selectedArtists.includes(artist);
                            const genre = ARTIST_GENRES[artist];
                            return (
                              <motion.button
                                key={artist}
                                whileTap={{ scale: 0.94 }}
                                whileHover={{ scale: 1.02 }}
                                onClick={() => toggleArtist(artist)}
                                className={cn(
                                  "flex items-center gap-2 px-3 py-3 rounded-xl text-left text-sm font-semibold border transition-all duration-200",
                                  sel
                                    ? "bg-violet-500/15 border-violet-500/50 text-violet-300 shadow-md shadow-violet-500/10"
                                    : "bg-white/4 border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground hover:bg-white/6"
                                )}
                              >
                                <div className={cn(
                                  "w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                                  sel ? "bg-violet-500" : "border border-white/15"
                                )}>
                                  {sel && <Check className="w-2.5 h-2.5 text-white" />}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs">{artist}</div>
                                  {genre && (
                                    <div className={cn("text-[9px] mt-0.5 truncate", sel ? "text-violet-300/60" : "text-muted-foreground/40")}>
                                      {genre}
                                    </div>
                                  )}
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      ) : (
                        // Browse mode: grouped by language
                        selectedLangs.map(lang => {
                          const langArtists = ARTISTS_BY_LANG[lang] ?? [];
                          return (
                            <div key={lang}>
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400/70">{lang} Artists</h3>
                                <div className="flex-1 h-px bg-violet-500/10" />
                                <span className="text-[10px] text-muted-foreground/30">{langArtists.length}</span>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {langArtists.map(artist => {
                                  const sel = selectedArtists.includes(artist);
                                  const genre = ARTIST_GENRES[artist];
                                  return (
                                    <motion.button
                                      key={artist}
                                      whileTap={{ scale: 0.94 }}
                                      whileHover={{ scale: 1.02 }}
                                      onClick={() => toggleArtist(artist)}
                                      className={cn(
                                        "flex items-center gap-2 px-3 py-3 rounded-xl text-left text-sm font-semibold border transition-all duration-200",
                                        sel
                                          ? "bg-violet-500/15 border-violet-500/50 text-violet-300 shadow-md shadow-violet-500/10"
                                          : "bg-white/4 border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground hover:bg-white/6"
                                      )}
                                    >
                                      <div className={cn(
                                        "w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-all",
                                        sel ? "bg-violet-500" : "border border-white/15"
                                      )}>
                                        {sel && <Check className="w-2.5 h-2.5 text-white" />}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-xs">{artist}</div>
                                        {genre && (
                                          <div className={cn("text-[9px] mt-0.5 truncate", sel ? "text-violet-300/60" : "text-muted-foreground/40")}>
                                            {genre}
                                          </div>
                                        )}
                                      </div>
                                    </motion.button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 mb-6 rounded-2xl border border-white/6"
                      style={{ background: "rgba(255,255,255,0.02)" }}>
                      <Music2 className="w-10 h-10 mb-3 text-muted-foreground/20" />
                      <p className="text-sm text-muted-foreground/40 text-center px-4">
                        Select languages in the previous step to discover artists
                      </p>
                    </div>
                  )}

                  {selectedArtists.length > 0 && (
                    <p className="text-center text-xs text-violet-400/70 mb-4 font-medium">
                      {selectedArtists.length} artist{selectedArtists.length !== 1 ? "s" : ""} selected
                    </p>
                  )}

                  <div className="flex gap-3">
                    <button onClick={() => go(2)}
                      className="flex items-center gap-1.5 px-5 py-4 rounded-2xl border border-white/10 text-muted-foreground font-bold hover:text-foreground hover:border-white/20 transition-all flex-shrink-0">
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={finish}
                      disabled={finishing}
                      className="flex-1 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-2xl shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-80"
                      style={{ background: "linear-gradient(135deg, hsl(35 92% 52%) 0%, hsl(20 90% 45%) 100%)", color: "white" }}
                    >
                      {finishing ? (
                        <Disc3 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          {selectedArtists.length > 0
                            ? `Start Listening · ${selectedArtists.length} artist${selectedArtists.length !== 1 ? "s" : ""}`
                            : "Start Listening"
                          }
                          <ChevronRight className="w-4 h-4" />
                        </>
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Mobile: auth user pill at bottom */}
        {authUser && (
          <div className="lg:hidden px-5 pb-6 flex justify-center">
            <div className="flex items-center gap-2 px-3 py-2 rounded-full border border-white/8"
              style={{ background: "rgba(255,255,255,0.03)" }}>
              {authUser.profileImageUrl ? (
                <img src={authUser.profileImageUrl} className="w-5 h-5 rounded-full object-cover flex-shrink-0" alt="You" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-[10px] font-bold text-primary">{(authUser.firstName ?? authUser.email ?? "U")[0].toUpperCase()}</span>
                </div>
              )}
              <span className="text-xs text-muted-foreground/50 font-medium truncate max-w-[160px]">
                {authUser.firstName ?? authUser.email ?? "Signed in"}
              </span>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
