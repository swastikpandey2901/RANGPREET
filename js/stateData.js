const STATE_DATA = {
    "ap": {
        "name": "Andhra Pradesh",
        "image": "map/andrapradesh.jpeg",
        "artForms": ["Kalamkari (Hand-painted or block-printed textile)", "Kondapalli Toys", "Leather Puppetry"],
        "districts": ["Alluri Sitharama Raju", "Anakapalli", "Anantapuramu", "Annamayya", "Bapatla", "Chittoor", "East Godavari", "Eluru", "Guntur", "Kakinada", "Konaseema", "Krishna", "Kurnool", "Nandyal", "NTR", "Palnadu", "Parvathipuram Manyam", "Prakasam", "Srikakulam", "Sri Potti Sriramulu Nellore", "Sri Sathya Sai", "Tirupati", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa"]
    },
    "ar": {
        "name": "Arunachal Pradesh",
        "image": "map/arunachal pradesh , sikkim.jpeg",
        "artForms": ["Thangka Painting", "Wood Carving", "Bamboo and Cane Craft"],
        "districts": ["Anjaw", "Changlang", "Dibang Valley", "East Kameng", "East Siang", "Itanagar Capital Complex", "Kamle", "Kra Daadi", "Kurung Kumey", "Lepa Rada", "Lohit", "Longding", "Lower Dibang Valley", "Lower Siang", "Lower Subansiri", "Namsai", "Pakke Kessang", "Papum Pare", "Shi Yomi", "Siang", "Tawang", "Tirap", "Upper Siang", "Upper Subansiri", "West Kameng", "West Siang"]
    },
    "as": {
        "name": "Assam",
        "image": "map/assam.jpeg",
        "artForms": ["Manuscript Painting", "Majuli Mask making", "Assamese Scroll painting"],
        "districts": ["Bajali", "Baksa", "Barpeta", "Biswanath", "Bongaigaon", "Cachar", "Charaideo", "Chirang", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Dima Hasao", "Goalpara", "Golaghat", "Hailakandi", "Hojai", "Jorhat", "Kamrup", "Kamrup Metropolitan", "Karbi Anglong", "Karimganj", "Kokrajhar", "Lakhimpur", "Majuli", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "South Salmara-Mankachar", "Tamulpur", "Tinsukia", "Udalguri", "West Karbi Anglong"]
    },
    "br": {
        "name": "Bihar",
        "image": "map/bihar.jpeg",
        "artForms": ["Madhubani (Mithila)", "Manjusha Art", "Tikuli Art"],
        "districts": ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"]
    },
    "ct": {
        "name": "Chhattisgarh",
        "image": "map/chhatisgarh.jpeg",
        "artForms": ["Dhokra Art (Bell Metal)", "Godna (Tattoo Art)", "Pithora Painting"],
        "districts": ["Balod", "Baloda Bazar-Bhatapara", "Balrampur-Ramanujganj", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband", "Gaurela-Pendra-Marwahi", "Janjgir-Champa", "Jashpur", "Kabirdham", "Kanker", "Kondagaon", "Korba", "Koriya", "Mahasamund", "Manendragarh-Chirmiri-Bharatpur", "Mohla-Manpur-Ambagarh Chowki", "Mungeli", "Narayanpur", "Raigarh", "Raipur", "Rajnandgaon", "Sarangarh-Bilaigarh", "Shakti", "Sukma", "Surajpur", "Surguja", "Khairagarh-Chhuikhadan-Gandai"]
    },
    "ga": {
        "name": "Goa",
        "image": "map/goa.jpeg",
        "artForms": ["Azulejos Tiles", "Coconut Shell Craft", "Kaavi Art"],
        "districts": ["North Goa", "South Goa"]
    },
    "gj": {
        "name": "Gujarat",
        "image": "map/gujrat.jpeg",
        "artForms": ["Pithora Painting", "Rogan Art", "Lippan Kaam (Mud Relief)"],
        "districts": ["Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Chhota Udepur", "Dahod", "Dang", "Devbhumi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kheda", "Kutch", "Mahisagar", "Mehsana", "Morbi", "Narmada", "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad"]
    },
    "hr": {
        "name": "Haryana",
        "image": "map/haryana.jpeg",
        "artForms": ["Phulkari (Shared with Punjab)", "Terracotta", "Wood Carving"],
        "districts": ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"]
    },
    "hp": {
        "name": "Himachal Pradesh",
        "image": "map/himachal pradesh.jpeg",
        "artForms": ["Kangra Miniature Painting", "Chamba Rumal", "Thangka"],
        "districts": ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"]
    },
    "jh": {
        "name": "Jharkhand",
        "image": "map/jharkhand.jpeg",
        "artForms": ["Sohrai and Khovar Painting", "Paitkar Painting", "Dhokra"],
        "districts": ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"]
    },
    "ka": {
        "name": "Karnataka",
        "image": "map/karnataka.jpeg",
        "artForms": ["Chittara Art", "Mysore Painting", "Ganjifa Cards"],
        "districts": ["Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayanagara", "Vijayapura", "Yadgir"]
    },
    "kl": {
        "name": "Kerala",
        "image": "map/kerala.jpeg",
        "artForms": ["Kerala Murals", "Kalamezhuthu (Floor Art)", "Theyyam headgear"],
        "districts": ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", "Thrissur", "Wayanad"]
    },
    "mp": {
        "name": "Madhya Pradesh",
        "image": "map/madhyapradesh.jpeg",
        "artForms": ["Gond Painting", "Bhil Art", "Mandana (Floor Art)"],
        "districts": ["Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur", "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Narmadapuram", "Indore", "Jabalpur", "Jhabua", "Katni", "Khandwa", "Khargone", "Mandla", "Mandsaur", "Morena", "Narsinghpur", "Neemuch", "Niwari", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur", "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha", "Mauganj", "Maihar", "Pandhurna"]
    },
    "mh": {
        "name": "Maharashtra",
        "image": "map/maharashtra.jpeg",
        "artForms": ["Warli Painting", "Pinguli Chitrakathi", "Paithani Weaving"],
        "districts": ["Ahmednagar", "Akola", "Amravati", "Chhatrapati Sambhajinagar", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Dhule", "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"]
    },
    "mn": {
        "name": "Manipur",
        "image": "map/manipur.jpeg",
        "artForms": ["Black Pottery (Longpi)", "Cane and Bamboo", "Tribal weaving"],
        "districts": ["Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Jiribam", "Kakching", "Kamjong", "Kangpokpi", "Noney", "Pherzawl", "Senapati", "Tamenglong", "Tengnoupal", "Thoubal", "Ukhrul"]
    },
    "ml": {
        "name": "Meghalaya",
        "image": "map/meghalaya.jpeg",
        "artForms": ["Cane and Bamboo Craft", "Jaintia Loin Weaving"],
        "districts": ["Eastern West Khasi Hills", "East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "North Garo Hills", "Ri Bhoi", "South Garo Hills", "South West Garo Hills", "South West Khasi Hills", "West Garo Hills", "West Jaintia Hills", "West Khasi Hills"]
    },
    "mz": {
        "name": "Mizoram",
        "image": "map/mizoram.jpeg",
        "artForms": ["Puan Weaving", "Bamboo Basketry"],
        "districts": ["Aizawl", "Champhai", "Hnahthial", "Khawzawl", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saiha", "Saitual", "Serchhip"]
    },
    "nl": {
        "name": "Nagaland",
        "image": "map/nagaland.jpeg",
        "artForms": ["Naga Shawl Weaving", "Beadwork", "Wood Carving"],
        "districts": ["Chümoukedima", "Dimapur", "Kiphire", "Kohima", "Longleng", "Mokokchung", "Mon", "Niuland", "Noklak", "Peren", "Phek", "Shamator", "Tseminyu", "Tuensang", "Wokha", "Zunheboto"]
    },
    "or": {
        "name": "Odisha",
        "image": "map/odisa.jpeg",
        "artForms": ["Pattachitra", "Saura Painting", "Appliqué Work (Pipli)"],
        "districts": ["Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Boudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjam", "Jagatsinghpur", "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj", "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Subarnapur", "Sundargarh"]
    },
    "pb": {
        "name": "Punjab",
        "image": "map/punjab.jpeg",
        "artForms": ["Phulkari", "Mud Wall Painting (Chowk Poorana)"],
        "districts": ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Malerkotla", "Mansa", "Moga", "Muktsar", "Pathankot", "Patiala", "Rupnagar", "Sahibzada Ajit Singh Nagar", "Sangrur", "Shahid Bhagat Singh Nagar", "Tarn Taran"]
    },
    "rj": {
        "name": "Rajasthan",
        "image": "map/rajasthan.jpeg",
        "artForms": ["Phad Painting", "Pichwai", "Miniature Painting", "Mandana"],
        "districts": ["Ajmer", "Alwar", "Anupgarh", "Balotra", "Banswara", "Baran", "Barmer", "Beawar", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu", "Dausa", "Deeg", "Dholpur", "Didwana-Kuchaman", "Dudha", "Dungarpur", "Ganganagar", "Gangapur City", "Hanumangarh", "Jaipur", "Jaipur Rural", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu", "Jodhpur", "Jodhpur Rural", "Kekri", "Kota", "Kotputli-Behror", "Nagaur", "Pali", "Phalodi", "Pratapgarh", "Rajsamand", "Salumbar", "Sanchore", "Sawai Madhopur", "Shahpura", "Sikar", "Sirohi", "Tonk", "Udaipur", "Neem Ka Thana", "Khairthal-Tijara"]
    },
    "sk": {
        "name": "Sikkim",
        "image": "map/arunachal pradesh , sikkim.jpeg",
        "artForms": ["Thangka Painting", "Carpet Weaving"],
        "districts": ["Gangtok", "Mangan", "Namchi", "Soreng", "Gyalshing", "Pakyong"]
    },
    "tn": {
        "name": "Tamil Nadu",
        "image": "map/tamil nadu.jpeg",
        "artForms": ["Tanjore Painting", "Toda Embroidery", "Kolam"],
        "districts": ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kanchipuram", "Kanyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar"]
    },
    "tg": {
        "name": "Telangana",
        "image": "map/talangana.jpeg",
        "artForms": ["Cheriyal Scroll Painting", "Nirmal Art", "Bidriware"],
        "districts": ["Adilabad", "Bhadradri Kothagudem", "Hanumakonda", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar", "Khammam", "Kumuram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak", "Medchal–Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri"]
    },
    "tr": {
        "name": "Tripura",
        "image": "map/tripura.jpeg",
        "artForms": ["Bamboo and Cane Work", "Risa Weaving"],
        "districts": ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"]
    },
    "up": {
        "name": "Uttar Pradesh",
        "image": "map/uttar pradesh.jpeg",
        "artForms": ["Sanjhi Art", "Mughal Miniature", "Chikan Embroidery"],
        "districts": ["Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kheri", "Kushinagar", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"]
    },
    "ut": {
        "name": "Uttarakhand",
        "image": "map/uttrakhand.jpeg",
        "artForms": ["Aipan (Floor Art)", "Wood Carving"],
        "districts": ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"]
    },
    "wb": {
        "name": "West Bengal",
        "image": "map/west bengal.jpeg",
        "artForms": ["Kalighat Painting", "Patachitra (Bengal Scroll)", "Terracotta"],
        "districts": ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"]
    },
    "jk": {
        "name": "Jammu and Kashmir",
        "image": "map/jammu and kashmer.jpeg",
        "artForms": ["Pashmina Shawls", "Kashmiri Papier-Mâché", "Walnut Wood Carving"],
        "districts": ["Srinagar", "Ganderbal", "Budgam", "Anantnag", "Bandipore", "Pulwama", "Kulgam", "Shopian", "Baramulla", "Kupwara", "Jammu", "Samba", "Kathua", "Udhampur", "Reasi", "Rajouri", "Ramban", "Doda", "Kishtwar", "Poonch"]
    },
    "an": {
        "name": "Andaman and Nicobar Islands",
        "image": "map/andaman and nicobar.jpeg",
        "artForms": ["Shell Crafts", "Cane and Bamboo Furniture"],
        "districts": ["North and Middle Andaman", "South Andaman", "Nicobar"]
    },
    "ld": {
        "name": "Lakshadweep",
        "image": "map/lakshwadeep.jpeg",
        "artForms": ["Coir Craft", "Tortoise Shell Art"],
        "districts": ["Agatti", "Amini", "Andrott", "Bitra", "Chetlat", "Kadmat", "Kalpeni", "Kavaratti", "Kiltan", "Minicoy"]
    }
};

window.STATE_DATA = STATE_DATA;
