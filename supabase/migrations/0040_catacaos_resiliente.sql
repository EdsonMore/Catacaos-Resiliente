-- 0040: Catacaos-Resiliente. Requiere 0034-0038. Segura de repetir.
-- 1. Zonas con contorno: cada distrito atendido guarda su polígono en zones.boundary y la base asigna
--    la zona del vecino según su ubicación. Sumar un distrito = insertar una fila (ver el final del archivo).
-- 2. Reportes con categoría (calle inundada, vivienda en riesgo, sin agua, desagüe, persona atrapada),
--    nivel de agua y hora real de captura (reportes hechos sin señal).
-- 3. Escalamiento por prioridad: persona atrapada a los 5 min, vivienda en riesgo a los 10, etc.
-- 4. Alertas tempranas (SENAMHI) con aviso a la zona cuando son naranja o roja.
-- 5. Directorio de albergues.

-- =====================================================================
-- 1. ZONAS CON CONTORNO
-- =====================================================================
ALTER TABLE public.zones ADD COLUMN IF NOT EXISTS boundary JSONB;
COMMENT ON COLUMN public.zones.boundary IS
  'Contorno del distrito como arreglo JSON de [longitud, latitud]. NULL = centro poblado de referencia (no es zona operativa).';

-- Ray casting sobre el contorno JSON (mismo algoritmo que src/utils/geo.ts).
CREATE OR REPLACE FUNCTION public.fn_punto_en_contorno(p_lat DOUBLE PRECISION, p_lng DOUBLE PRECISION, p_boundary JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  n INT; i INT; j INT;
  xi DOUBLE PRECISION; yi DOUBLE PRECISION; xj DOUBLE PRECISION; yj DOUBLE PRECISION;
  dentro BOOLEAN := FALSE;
BEGIN
  IF p_lat IS NULL OR p_lng IS NULL OR p_boundary IS NULL OR jsonb_typeof(p_boundary) <> 'array' THEN
    RETURN FALSE;
  END IF;
  n := jsonb_array_length(p_boundary);
  IF n < 3 THEN RETURN FALSE; END IF;
  j := n - 1;
  FOR i IN 0..n - 1 LOOP
    xi := (p_boundary -> i ->> 0)::DOUBLE PRECISION; yi := (p_boundary -> i ->> 1)::DOUBLE PRECISION;
    xj := (p_boundary -> j ->> 0)::DOUBLE PRECISION; yj := (p_boundary -> j ->> 1)::DOUBLE PRECISION;
    IF (yi > p_lat) <> (yj > p_lat) AND p_lng < (xj - xi) * (p_lat - yi) / (yj - yi) + xi THEN
      dentro := NOT dentro;
    END IF;
    j := i;
  END LOOP;
  RETURN dentro;
END $$;

-- Zona operativa (distrito con contorno) que contiene el punto, o NULL si está fuera de todas.
-- SECURITY DEFINER: la llaman los triggers de auth.users, cuyo rol no lee public.zones.
CREATE OR REPLACE FUNCTION public.fn_zona_por_ubicacion(p_lat DOUBLE PRECISION, p_lng DOUBLE PRECISION)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT z.id FROM public.zones z
   WHERE z.boundary IS NOT NULL AND public.fn_punto_en_contorno(p_lat, p_lng, z.boundary)
   ORDER BY z.name LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.fn_zona_por_ubicacion(DOUBLE PRECISION, DOUBLE PRECISION)
  TO anon, authenticated, service_role;

-- Distrito principal: Catacaos (OpenStreetMap, relación 1986174, ODbL).
INSERT INTO public.zones (name, city, center_lat, center_lng, boundary)
VALUES ('Catacaos', 'Piura', -5.265480, -80.676080, '[[-80.80513,-5.22199],[-80.7852602,-5.2219046],[-80.7562924,-5.2757511],[-80.7531381,-5.2854303],[-80.7526875,-5.2868832],[-80.7521564,-5.2885551],[-80.7513249,-5.291087],[-80.7511318,-5.291712],[-80.7506329,-5.2915731],[-80.7499731,-5.2915197],[-80.7491201,-5.2914128],[-80.7492542,-5.2916105],[-80.7494098,-5.2920378],[-80.7499033,-5.2926574],[-80.7503218,-5.2930153],[-80.7504398,-5.2932397],[-80.750472,-5.2934854],[-80.7504022,-5.2938272],[-80.7500535,-5.2939875],[-80.7495332,-5.2942973],[-80.7490289,-5.294746],[-80.7480526,-5.2965621],[-80.7443941,-5.2993076],[-80.7442117,-5.29872],[-80.7430852,-5.2969467],[-80.7368732,-5.3008139],[-80.7347489,-5.30216],[-80.7332039,-5.3033778],[-80.7310849,-5.3046598],[-80.7278609,-5.3068925],[-80.7268471,-5.3076456],[-80.7260853,-5.3083454],[-80.7256768,-5.309391],[-80.7254158,-5.3098331],[-80.7209134,-5.3074813],[-80.719859,-5.3067778],[-80.7188113,-5.3056742],[-80.7183714,-5.3046669],[-80.7180282,-5.3041441],[-80.7176279,-5.3042697],[-80.7173275,-5.3042256],[-80.7165927,-5.3041423],[-80.7160257,-5.3037703],[-80.7158017,-5.3036235],[-80.7149756,-5.3029291],[-80.7142246,-5.3021065],[-80.7137096,-5.3015297],[-80.7133234,-5.3010062],[-80.7123363,-5.3000768],[-80.7108343,-5.2992916],[-80.7090211,-5.2984743],[-80.7086389,-5.2981392],[-80.7085159,-5.3002961],[-80.7065739,-5.3012934],[-80.7045806,-5.3019913],[-80.7034245,-5.3022223],[-80.7025102,-5.3007592],[-80.701226,-5.3008988],[-80.7010818,-5.3031748],[-80.7012963,-5.3046811],[-80.7012534,-5.3054076],[-80.7008457,-5.3076723],[-80.7001591,-5.3095418],[-80.7000196,-5.3107276],[-80.6995911,-5.3122479],[-80.6985229,-5.3121805],[-80.6957227,-5.3131847],[-80.6939471,-5.3133716],[-80.6917369,-5.3129763],[-80.6898969,-5.3126452],[-80.688993,-5.3134197],[-80.6875339,-5.3138684],[-80.6869277,-5.313879],[-80.6865239,-5.3138827],[-80.6858203,-5.3138827],[-80.6852079,-5.3138676],[-80.6848303,-5.313863],[-80.683803,-5.313863],[-80.6831667,-5.3138548],[-80.6829857,-5.313848],[-80.6827413,-5.3138579],[-80.6826165,-5.3138434],[-80.6824254,-5.3139024],[-80.6819558,-5.3140465],[-80.6814887,-5.314182],[-80.6808025,-5.3143904],[-80.6805482,-5.3144605],[-80.679786,-5.314677],[-80.6791478,-5.3148679],[-80.6787688,-5.3149748],[-80.6758164,-5.3157713],[-80.6756114,-5.315836],[-80.674949,-5.3159328],[-80.6746513,-5.3159969],[-80.6741068,-5.3161064],[-80.6734389,-5.3162559],[-80.6729883,-5.3163414],[-80.6727362,-5.3163788],[-80.6724545,-5.3164055],[-80.6721836,-5.3164536],[-80.6715059,-5.3165683],[-80.670668,-5.3166387],[-80.6701016,-5.3166972],[-80.6696445,-5.3167461],[-80.6681737,-5.3168809],[-80.6678331,-5.3169129],[-80.666416,-5.3170195],[-80.6661272,-5.3169396],[-80.6657249,-5.3169877],[-80.6652528,-5.3170785],[-80.6646466,-5.3172307],[-80.6643811,-5.3172868],[-80.6641692,-5.3172895],[-80.6637964,-5.3172975],[-80.6634745,-5.3172654],[-80.6631285,-5.3172468],[-80.6625411,-5.3173162],[-80.66109,-5.3176634],[-80.6599313,-5.3179812],[-80.6582683,-5.318518],[-80.6551543,-5.3192684],[-80.6539902,-5.3195195],[-80.6532982,-5.3196236],[-80.651941,-5.3197839],[-80.6506482,-5.3199281],[-80.648229,-5.3202288],[-80.6455371,-5.3204757],[-80.6430083,-5.3209102],[-80.6425514,-5.3213482],[-80.6378957,-5.3212534],[-80.6218386,-5.3208761],[-80.6122685,-5.3144879],[-80.6119681,-5.3104285],[-80.6109687,-5.3088007],[-80.6060312,-5.3056777],[-80.6006797,-5.307041],[-80.5969551,-5.3068847],[-80.5937187,-5.307207],[-80.5908184,-5.3055722],[-80.5899257,-5.3033691],[-80.5882989,-5.3012715],[-80.5860957,-5.301377],[-80.5816895,-5.3034218],[-80.5800117,-5.303791],[-80.5779101,-5.3040507],[-80.5764237,-5.3036601],[-80.5741875,-5.3040507],[-80.5729805,-5.3042617],[-80.5706739,-5.3039472],[-80.5693281,-5.304547],[-80.5662246,-5.3034375],[-80.5631719,-5.304209],[-80.5613457,-5.3036601],[-80.5478535,-5.3021621],[-80.5442851,-5.3022676],[-80.541873,-5.3013242],[-80.5377811,-5.3016387],[-80.5334082,-5.3029922],[-80.5297539,-5.3027402],[-80.523459,-5.301586],[-80.5147832,-5.300334],[-80.5054706,-5.3009981],[-80.5001485,-5.3023301],[-80.4971777,-5.3037363],[-80.4967189,-5.3037838],[-80.4936947,-5.3040802],[-80.5035211,-5.3374553],[-80.5027485,-5.3647587],[-80.5171252,-5.3874038],[-80.5249572,-5.418486],[-80.5256347,-5.4210918],[-80.5266953,-5.4226088],[-80.528369,-5.42498],[-80.5306006,-5.428056],[-80.5396557,-5.4371559],[-80.5450631,-5.4461916],[-80.548668,-5.4623829],[-80.5666709,-5.4760213],[-80.567334,-5.4846308],[-80.5675829,-5.4868292],[-80.5525801,-5.4922695],[-80.5489707,-5.5115566],[-80.5423886,-5.5447246],[-80.5375292,-5.5681738],[-80.5346289,-5.6016055],[-80.5023047,-5.6141152],[-80.4478496,-5.6334726],[-80.3596934,-5.6658613],[-80.3429687,-5.6720058],[-80.3229727,-5.6793262],[-80.3209844,-5.6785918],[-80.3181504,-5.6787578],[-80.3157285,-5.6784257],[-80.3136426,-5.6774238],[-80.3117246,-5.6777578],[-80.3072187,-5.6759218],[-80.3035489,-5.6759218],[-80.298627,-5.6767578],[-80.2912011,-5.6779257],[-80.2868632,-5.6812637],[-80.2851954,-5.6817637],[-80.2824414,-5.6820137],[-80.2783535,-5.6840156],[-80.2730136,-5.6866016],[-80.2678416,-5.6876856],[-80.2638379,-5.6906055],[-80.261502,-5.6918575],[-80.2581641,-5.6919413],[-80.2539101,-5.6939435],[-80.2520547,-5.6956815],[-80.2498222,-5.6986152],[-80.2474024,-5.7017851],[-80.2453145,-5.7026211],[-80.2434805,-5.7044551],[-80.2410626,-5.707125],[-80.2392266,-5.707875],[-80.2376406,-5.707709],[-80.2350547,-5.709461],[-80.2306329,-5.7129648],[-80.2286309,-5.7142988],[-80.222957,-5.7156347],[-80.221457,-5.7166347],[-80.2179531,-5.7188047],[-80.2076895,-5.7214766],[-80.2036035,-5.7244785],[-80.1954277,-5.7324023],[-80.1931739,-5.7342382],[-80.1901699,-5.7352382],[-80.1849142,-5.7383262],[-80.1813301,-5.7409121],[-80.1790742,-5.7445],[-80.1773574,-5.7466797],[-80.1684804,-5.7523418],[-80.1623417,-5.755336],[-80.1604707,-5.7556797],[-80.1543809,-5.7586836],[-80.1486249,-5.7619356],[-80.1463711,-5.7639395],[-80.1433672,-5.7642735],[-80.1406992,-5.7651896],[-80.1379454,-5.7682773],[-80.1282676,-5.7739492],[-80.1240664,-5.7771387],[-80.112416,-5.784545],[-80.1105801,-5.7856308],[-80.1090801,-5.7877987],[-80.1008204,-5.7918027],[-80.0967698,-5.7933797],[-80.0921473,-5.7951292],[-80.0952244,-5.7829979],[-80.096984,-5.7799664],[-80.0978423,-5.7773619],[-80.0992156,-5.7752697],[-80.0996447,-5.7726224],[-80.1010609,-5.770701],[-80.1017046,-5.7686515],[-80.1024771,-5.7673279],[-80.102284,-5.7641896],[-80.1029277,-5.7615636],[-80.1015759,-5.7558634],[-80.1015115,-5.7509743],[-80.0996661,-5.7476438],[-80.100031,-5.7430748],[-80.0985719,-5.7394026],[-80.0988294,-5.7359866],[-80.0932504,-5.7310333],[-80.0911904,-5.7265924],[-80.0917912,-5.7234325],[-80.0909329,-5.7198456],[-80.0913621,-5.7171127],[-80.0900746,-5.7140381],[-80.0902463,-5.7122446],[-80.0941087,-5.7082306],[-80.0935079,-5.7052414],[-80.0953103,-5.7025084],[-80.0892163,-5.7023376],[-80.0700761,-5.6975549],[-80.066557,-5.6981527],[-80.0612355,-5.6845729],[-80.0659562,-5.6777402],[-80.0711919,-5.6735551],[-80.0701619,-5.6709074],[-80.0681878,-5.667918],[-80.0663854,-5.6563874],[-80.0697328,-5.6463086],[-80.0681878,-5.6410129],[-80.0637246,-5.6309338],[-80.0571156,-5.6187191],[-80.0575448,-5.6159003],[-80.0554849,-5.6078709],[-80.0568581,-5.5981329],[-80.0558283,-5.5929221],[-80.0572015,-5.5865155],[-80.0570299,-5.5780585],[-80.0528241,-5.5628956],[-80.0529105,-5.5550686],[-80.0545407,-5.5538831],[-80.055635,-5.5539258],[-80.0581026,-5.5550577],[-80.0681448,-5.5573002],[-80.0707412,-5.5571934],[-80.072093,-5.5555062],[-80.072887,-5.5555703],[-80.0744963,-5.5570439],[-80.075934,-5.5583253],[-80.0783372,-5.5599484],[-80.0803328,-5.5604824],[-80.0825858,-5.560728],[-80.0827481,-5.5606028],[-80.083015,-5.5603969],[-80.0842246,-5.5593418],[-80.084623,-5.557502],[-80.0846719,-5.5566582],[-80.0850195,-5.5562597],[-80.0851172,-5.5558125],[-80.0851172,-5.5552656],[-80.0863632,-5.552332],[-80.0882012,-5.5472617],[-80.0892461,-5.5452226],[-80.0908867,-5.5432343],[-80.0923535,-5.5416288],[-80.0939687,-5.5407988],[-80.0951132,-5.5405507],[-80.096207,-5.5398533],[-80.0972011,-5.5390586],[-80.0980957,-5.5379648],[-80.0987422,-5.5369707],[-80.0997382,-5.5360253],[-80.1015761,-5.5343847],[-80.1028185,-5.5334902],[-80.1038612,-5.5328965],[-80.1041601,-5.5324981],[-80.1045586,-5.5313535],[-80.105252,-5.529166],[-80.1060996,-5.5273262],[-80.1076895,-5.5228516],[-80.1080391,-5.5207128],[-80.1080391,-5.5190722],[-80.1088711,-5.5186152],[-80.1105292,-5.5177637],[-80.1106895,-5.5176895],[-80.1125079,-5.5168086],[-80.1125976,-5.5167362],[-80.1146699,-5.5159433],[-80.1167851,-5.5150957],[-80.1186289,-5.5142871],[-80.1199024,-5.5136913],[-80.1203789,-5.5134453],[-80.1210605,-5.5130957],[-80.1211524,-5.5130663],[-80.1219492,-5.5126641],[-80.1220625,-5.5126347],[-80.1229922,-5.5121582],[-80.1238105,-5.5117832],[-80.124416,-5.5115058],[-80.1248652,-5.5112988],[-80.1259042,-5.5108222],[-80.1269042,-5.5093457],[-80.1299336,-5.5060156],[-80.1345507,-5.4993516],[-80.1446211,-5.4852715],[-80.1552382,-5.4705311],[-80.1598906,-5.4640683],[-80.1693829,-5.451252],[-80.1805722,-5.4370332],[-80.1844864,-5.4322695],[-80.1899924,-5.4243847],[-80.1956914,-5.4164257],[-80.2044082,-5.4043398],[-80.2120176,-5.3944023],[-80.2210215,-5.3820937],[-80.2291074,-5.3710566],[-80.2348047,-5.3630723],[-80.2375,-5.3596132],[-80.2394316,-5.3572226],[-80.2488261,-5.3451172],[-80.2525039,-5.3399296],[-80.2596733,-5.3299777],[-80.2601051,-5.329708],[-80.2628947,-5.327713],[-80.266285,-5.3257474],[-80.2786017,-5.3175859],[-80.3180312,-5.292127],[-80.3181816,-5.2920645],[-80.3192854,-5.2913487],[-80.3205729,-5.2903018],[-80.3221607,-5.289554],[-80.3238774,-5.2882934],[-80.3253579,-5.2873319],[-80.3276754,-5.2858469],[-80.330291,-5.2840606],[-80.3487559,-5.2624472],[-80.3509906,-5.260325],[-80.3514887,-5.2597782],[-80.3511391,-5.2580379],[-80.3501957,-5.2555515],[-80.3496488,-5.2531649],[-80.3494495,-5.2513758],[-80.3492016,-5.2500809],[-80.3482075,-5.2476962],[-80.3473127,-5.2449618],[-80.3470628,-5.2421297],[-80.3467641,-5.2396434],[-80.3467641,-5.2385497],[-80.3469145,-5.2368094],[-80.3470628,-5.2354675],[-80.346807,-5.2331785],[-80.3468773,-5.2331765],[-80.3546114,-5.2340487],[-80.3648007,-5.2324452],[-80.3650176,-5.2324218],[-80.3760527,-5.2312402],[-80.3866191,-5.230586],[-80.3938965,-5.2311231],[-80.4029726,-5.2310235],[-80.4116114,-5.2314628],[-80.4145039,-5.2324277],[-80.4210664,-5.2318183],[-80.4210801,-5.2318163],[-80.4225274,-5.2316816],[-80.4277461,-5.232252],[-80.436207,-5.2328652],[-80.4408105,-5.2325137],[-80.4476954,-5.2320762],[-80.4532617,-5.2326016],[-80.4597949,-5.2342246],[-80.4687402,-5.2384766],[-80.4726426,-5.2393985],[-80.4772461,-5.2392226],[-80.4810156,-5.2399238],[-80.4843049,-5.2407128],[-80.4870664,-5.2409766],[-80.4920215,-5.2409766],[-80.4995605,-5.2393985],[-80.505832,-5.2383906],[-80.5109629,-5.2375566],[-80.5154785,-5.2360663],[-80.516873,-5.2356055],[-80.5169141,-5.2356172],[-80.5169434,-5.2356387],[-80.5186289,-5.2368242],[-80.5201895,-5.2381915],[-80.522625,-5.2394141],[-80.5232207,-5.2397403],[-80.5249082,-5.2406191],[-80.5265037,-5.241879],[-80.5270996,-5.2425663],[-80.528957,-5.244086],[-80.5306426,-5.2446406],[-80.5314824,-5.2446231],[-80.5330176,-5.2447051],[-80.5345332,-5.2453457],[-80.5353614,-5.2459746],[-80.5385722,-5.2489062],[-80.5401954,-5.2503457],[-80.541459,-5.251334],[-80.542586,-5.2517871],[-80.5443555,-5.2516523],[-80.5452129,-5.2517617],[-80.5466739,-5.2525762],[-80.5489824,-5.2542422],[-80.5511739,-5.2558731],[-80.5537187,-5.2574121],[-80.5554316,-5.2581016],[-80.5671001,-5.2561789],[-80.600228,-5.2479791],[-80.6218815,-5.2489781],[-80.6291127,-5.2345013],[-80.6300139,-5.2353827],[-80.6340158,-5.2323484],[-80.6357029,-5.2311385],[-80.6381089,-5.2331765],[-80.6395975,-5.2321267],[-80.6407401,-5.2313334],[-80.6430817,-5.2297094],[-80.6438595,-5.2291672],[-80.6463701,-5.2274391],[-80.6471828,-5.2268581],[-80.6475945,-5.2265776],[-80.6480175,-5.2262871],[-80.6485507,-5.2259085],[-80.6546903,-5.2228021],[-80.6544811,-5.2210979],[-80.6542933,-5.2187474],[-80.6540456,-5.2174447],[-80.6634034,-5.2145738],[-80.667146,-5.2189362],[-80.6916898,-5.2021043],[-80.6903017,-5.1988921],[-80.6918764,-5.1970952],[-80.6924665,-5.1960801],[-80.6930029,-5.1949262],[-80.6933409,-5.1940447],[-80.6971645,-5.1886368],[-80.7070148,-5.1742081],[-80.7074761,-5.1733052],[-80.70768,-5.1721138],[-80.7073243,-5.1701416],[-80.7095414,-5.1697523],[-80.7136828,-5.1684968],[-80.7140046,-5.1685449],[-80.714187,-5.1683686],[-80.7145733,-5.1682297],[-80.7208175,-5.1662636],[-80.72321,-5.1655424],[-80.7246584,-5.1650508],[-80.7260319,-5.1644083],[-80.7266915,-5.1640998],[-80.7275122,-5.1636137],[-80.7295239,-5.1626253],[-80.7299852,-5.1623368],[-80.7310259,-5.1618025],[-80.731836,-5.1614766],[-80.7326782,-5.1612095],[-80.7331932,-5.1611881],[-80.7339495,-5.1608889],[-80.7348669,-5.1603012],[-80.7393164,-5.1574723],[-80.7677679,-5.1514946],[-80.768082,-5.1520038],[-80.769457,-5.1555351],[-80.7714375,-5.1583086],[-80.7720489,-5.1596055],[-80.7728417,-5.162127],[-80.7736329,-5.1645742],[-80.7739941,-5.1663028],[-80.7757402,-5.1738457],[-80.7759395,-5.1745566],[-80.7762266,-5.1750722],[-80.7768164,-5.1757128],[-80.7781191,-5.1767871],[-80.7785547,-5.1773476],[-80.7788614,-5.1779648],[-80.7792715,-5.1786035],[-80.7797559,-5.1789882],[-80.7805507,-5.1793457],[-80.7814707,-5.1798066],[-80.7819882,-5.1804923],[-80.7824199,-5.1811016],[-80.7835937,-5.1818535],[-80.7846954,-5.1832343],[-80.7855899,-5.1845898],[-80.7857579,-5.185705],[-80.786459,-5.1866895],[-80.7866132,-5.1884531],[-80.7872539,-5.1905],[-80.7878926,-5.192086],[-80.7889922,-5.194543],[-80.7903476,-5.1967147],[-80.7931621,-5.2001191],[-80.7944941,-5.2015526],[-80.7972305,-5.2053887],[-80.7985605,-5.2077441],[-80.7997891,-5.2103027],[-80.8028233,-5.2157397],[-80.8043897,-5.2197036],[-80.80513,-5.22199]]'::jsonb)
ON CONFLICT (name) DO UPDATE
  SET boundary = EXCLUDED.boundary, center_lat = EXCLUDED.center_lat, center_lng = EXCLUDED.center_lng, updated_at = now();

-- Castilla sigue atendida: su contorno (OSM 1986173) pasa de fn_castilla_contiene a la tabla.
UPDATE public.zones SET boundary = '[[-80.6485507,-5.2259085],[-80.6480175,-5.2262871],[-80.6475945,-5.2265776],[-80.6471828,-5.2268581],[-80.6463701,-5.2274391],[-80.6438595,-5.2291672],[-80.6430817,-5.2297094],[-80.6407401,-5.2313334],[-80.6395975,-5.2321267],[-80.6381089,-5.2331765],[-80.6357029,-5.2311385],[-80.6340158,-5.2323484],[-80.6300139,-5.2353827],[-80.6291127,-5.2345013],[-80.6218815,-5.2489781],[-80.600228,-5.2479791],[-80.5671001,-5.2561789],[-80.5554316,-5.2581016],[-80.5537187,-5.2574121],[-80.5511739,-5.2558731],[-80.5489824,-5.2542422],[-80.5466739,-5.2525762],[-80.5452129,-5.2517617],[-80.5443555,-5.2516523],[-80.542586,-5.2517871],[-80.541459,-5.251334],[-80.5401954,-5.2503457],[-80.5385722,-5.2489062],[-80.5353614,-5.2459746],[-80.5345332,-5.2453457],[-80.5330176,-5.2447051],[-80.5314824,-5.2446231],[-80.5306426,-5.2446406],[-80.528957,-5.244086],[-80.5270996,-5.2425663],[-80.5265037,-5.241879],[-80.5249082,-5.2406191],[-80.5232207,-5.2397403],[-80.522625,-5.2394141],[-80.5201895,-5.2381915],[-80.5186289,-5.2368242],[-80.5169434,-5.2356387],[-80.5169141,-5.2356172],[-80.516873,-5.2356055],[-80.5154785,-5.2360663],[-80.5109629,-5.2375566],[-80.505832,-5.2383906],[-80.4995605,-5.2393985],[-80.4920215,-5.2409766],[-80.4870664,-5.2409766],[-80.4843049,-5.2407128],[-80.4810156,-5.2399238],[-80.4772461,-5.2392226],[-80.4726426,-5.2393985],[-80.4687402,-5.2384766],[-80.4597949,-5.2342246],[-80.4532617,-5.2326016],[-80.4476954,-5.2320762],[-80.4408105,-5.2325137],[-80.436207,-5.2328652],[-80.4277461,-5.232252],[-80.4225274,-5.2316816],[-80.4210801,-5.2318163],[-80.4210664,-5.2318183],[-80.4145039,-5.2324277],[-80.4116114,-5.2314628],[-80.4029726,-5.2310235],[-80.3938965,-5.2311231],[-80.3866191,-5.230586],[-80.3760527,-5.2312402],[-80.3650176,-5.2324218],[-80.3649434,-5.2321836],[-80.36325,-5.2269923],[-80.3624979,-5.223295],[-80.3618086,-5.2164647],[-80.3605547,-5.2082538],[-80.3572325,-5.1968496],[-80.3569824,-5.1897051],[-80.3523732,-5.1733532],[-80.3497339,-5.1480717],[-80.353711,-5.1400726],[-80.3733723,-5.1438058],[-80.3884824,-5.1466288],[-80.388747,-5.1466406],[-80.3887582,-5.1466411],[-80.3921542,-5.146793],[-80.3921719,-5.146793],[-80.4032402,-5.1472871],[-80.446209,-5.1442538],[-80.4464257,-5.1443281],[-80.4441661,-5.1408788],[-80.4423809,-5.1362383],[-80.4411914,-5.1311231],[-80.4404767,-5.125293],[-80.4385742,-5.1197012],[-80.4370274,-5.1164882],[-80.4369082,-5.1133945],[-80.4353614,-5.1067325],[-80.4339336,-5.1018555],[-80.433289,-5.096375],[-80.4329824,-5.0937656],[-80.4329824,-5.0893632],[-80.4335761,-5.0869843],[-80.4325059,-5.0828203],[-80.4308399,-5.0781797],[-80.4288184,-5.0748476],[-80.4250097,-5.0681856],[-80.4217989,-5.0624746],[-80.420998,-5.0575586],[-80.4210742,-5.0575038],[-80.4282127,-5.0510781],[-80.4361699,-5.0438047],[-80.4362129,-5.0437656],[-80.4386992,-5.0414941],[-80.4943614,-4.9906426],[-80.4998303,-4.9858124],[-80.5006135,-4.9845726],[-80.5024481,-4.9824884],[-80.5027271,-4.9864644],[-80.5028343,-4.9890509],[-80.5029631,-4.9913168],[-80.503521,-4.9997604],[-80.5038643,-5.0008292],[-80.5065251,-5.0041638],[-80.5092717,-5.0064297],[-80.5201722,-5.003266],[-80.5306435,-5.0010857],[-80.5386258,-4.9983068],[-80.5426169,-4.9980503],[-80.5521441,-4.9960409],[-80.5532974,-4.9786619],[-80.5536515,-4.9787581],[-80.5549282,-4.9788009],[-80.5552582,-4.9789393],[-80.5591393,-4.9739697],[-80.5614889,-4.9690691],[-80.5620897,-4.9678345],[-80.5623901,-4.9672039],[-80.5639136,-4.9667657],[-80.5666709,-4.9669474],[-80.5695677,-4.9688072],[-80.5739236,-4.9744935],[-80.5772495,-4.9774862],[-80.5796528,-4.9770373],[-80.5815196,-4.9736598],[-80.5829573,-4.9722916],[-80.5860472,-4.9720779],[-80.5898023,-4.9730612],[-80.5912829,-4.9732322],[-80.5927205,-4.9743438],[-80.5930853,-4.975092],[-80.5940831,-4.9751668],[-80.6027225,-4.9751054],[-80.6023228,-4.983477],[-80.6022155,-4.9847436],[-80.6021404,-4.9858017],[-80.6020975,-4.9866033],[-80.6020117,-4.9876294],[-80.6018829,-4.9886448],[-80.6015933,-4.9898205],[-80.5999518,-4.9911244],[-80.5978811,-4.9925994],[-80.5957568,-4.9933476],[-80.5948663,-4.9942561],[-80.5942547,-4.9951111],[-80.594185,-4.9959715],[-80.5941635,-4.9969976],[-80.5938792,-4.9984351],[-80.5935788,-4.9998032],[-80.5934715,-5.0015346],[-80.5934715,-5.004741],[-80.5941153,-5.0082894],[-80.5948449,-5.0098925],[-80.5974412,-5.0112179],[-80.5986589,-5.0120355],[-80.6024194,-5.0148945],[-80.6048656,-5.0172137],[-80.6056059,-5.018197],[-80.606271,-5.0190734],[-80.6069684,-5.0198963],[-80.6075692,-5.0210078],[-80.6077945,-5.0220232],[-80.6081915,-5.0234981],[-80.6084705,-5.0247699],[-80.6086636,-5.0259883],[-80.608685,-5.0285319],[-80.6086636,-5.0309259],[-80.6090284,-5.0327214],[-80.6098223,-5.0343032],[-80.612762,-5.0382361],[-80.6202293,-5.0456104],[-80.6236196,-5.0492868],[-80.6277395,-5.0541601],[-80.6288982,-5.0558487],[-80.629735,-5.0572594],[-80.6295204,-5.059525],[-80.6285978,-5.0609571],[-80.6248856,-5.0644411],[-80.6179118,-5.0704044],[-80.6167317,-5.0724135],[-80.6164527,-5.0734822],[-80.6172896,-5.0747432],[-80.6201649,-5.0759615],[-80.6203151,-5.077821],[-80.6191564,-5.081198],[-80.6186092,-5.0825979],[-80.6186038,-5.083314],[-80.618341,-5.0838269],[-80.6180406,-5.0847727],[-80.6176865,-5.0856436],[-80.6176597,-5.0862367],[-80.6176865,-5.0869421],[-80.618062,-5.0878825],[-80.6187755,-5.0888282],[-80.6213343,-5.0913503],[-80.6226647,-5.0924189],[-80.6234908,-5.0932845],[-80.6245852,-5.0942142],[-80.6256151,-5.0950798],[-80.6264734,-5.0959027],[-80.6273532,-5.0965866],[-80.6284234,-5.0970408],[-80.6292361,-5.0974309],[-80.6307784,-5.0986758],[-80.6317225,-5.099854],[-80.6317467,-5.1002547],[-80.6322268,-5.1011711],[-80.6329537,-5.1022825],[-80.6335652,-5.1037679],[-80.634445,-5.1062471],[-80.6348097,-5.1080744],[-80.6346917,-5.109827],[-80.6340695,-5.1137701],[-80.6322348,-5.1165058],[-80.6308937,-5.1181194],[-80.6299818,-5.1191987],[-80.6285763,-5.1196582],[-80.6272352,-5.1197864],[-80.6260443,-5.1197544],[-80.6245315,-5.1189529],[-80.623169,-5.1191666],[-80.6202829,-5.1205879],[-80.6191993,-5.121058],[-80.6185556,-5.1220625],[-80.6184483,-5.1229602],[-80.6183732,-5.1236227],[-80.6184054,-5.1241677],[-80.6183839,-5.1248729],[-80.618459,-5.1253752],[-80.6185395,-5.1264732],[-80.6171957,-5.1412917],[-80.6169891,-5.1421439],[-80.6166887,-5.1432685],[-80.6166995,-5.1440993],[-80.6174666,-5.1460628],[-80.6178877,-5.1486247],[-80.6176221,-5.1493086],[-80.6175846,-5.1500966],[-80.6173888,-5.1510183],[-80.6170857,-5.1516353],[-80.6166351,-5.1522898],[-80.6160182,-5.153126],[-80.6155515,-5.153687],[-80.6151599,-5.1542186],[-80.614787,-5.155068],[-80.6145188,-5.1559923],[-80.6144397,-5.1565306],[-80.6144263,-5.1568726],[-80.6144491,-5.1571063],[-80.6151545,-5.1591525],[-80.6155944,-5.1598257],[-80.6161845,-5.1606699],[-80.6165063,-5.1614499],[-80.6166995,-5.162091],[-80.6170106,-5.1625398],[-80.6173003,-5.1631595],[-80.6175792,-5.1638327],[-80.6179011,-5.1646555],[-80.6184161,-5.1656919],[-80.6187701,-5.1663651],[-80.6191886,-5.1671879],[-80.6194353,-5.1678076],[-80.6196928,-5.1683205],[-80.6200791,-5.1688655],[-80.6206048,-5.1702011],[-80.6208623,-5.1707567],[-80.6212592,-5.1715902],[-80.6218278,-5.1728457],[-80.6224448,-5.1746034],[-80.6227022,-5.1754956],[-80.6229758,-5.1774082],[-80.6230563,-5.1781188],[-80.6233192,-5.1789255],[-80.6238502,-5.1797536],[-80.6244081,-5.1805069],[-80.6247461,-5.1810625],[-80.6251726,-5.1816422],[-80.6253308,-5.182286],[-80.6253818,-5.1827935],[-80.6253094,-5.1832236],[-80.6251135,-5.1838005],[-80.6246656,-5.1848984],[-80.6245583,-5.1852938],[-80.6244028,-5.1863436],[-80.6243813,-5.187169],[-80.6243706,-5.1884191],[-80.6242633,-5.1890655],[-80.6241721,-5.1900058],[-80.6239736,-5.1919371],[-80.623869,-5.1924847],[-80.6238395,-5.1933234],[-80.6237912,-5.1945736],[-80.6238288,-5.1951238],[-80.623979,-5.1960187],[-80.624215,-5.1973516],[-80.6245852,-5.1989543],[-80.6250492,-5.2002231],[-80.6255078,-5.2010966],[-80.62657,-5.2032068],[-80.6270635,-5.2041577],[-80.6276,-5.2052369],[-80.6285334,-5.207331],[-80.6290698,-5.2084957],[-80.629499,-5.2094893],[-80.6298316,-5.2103975],[-80.6304538,-5.2116155],[-80.6313872,-5.2134319],[-80.6319988,-5.2142119],[-80.633179,-5.2155688],[-80.6338227,-5.2161778],[-80.6345844,-5.216712],[-80.635829,-5.2173103],[-80.6371808,-5.2177484],[-80.6392086,-5.2184536],[-80.6408501,-5.219319],[-80.6419122,-5.2197624],[-80.6429905,-5.2206278],[-80.6441599,-5.22152],[-80.6445783,-5.2219794],[-80.6450075,-5.2222786],[-80.6454635,-5.222567],[-80.6458658,-5.2227326],[-80.6464559,-5.2230318],[-80.6473839,-5.2234592],[-80.6478506,-5.2238011],[-80.6482154,-5.2242071],[-80.64854,-5.2252995],[-80.6485507,-5.2259085]]'::jsonb, updated_at = now() WHERE name = 'Castilla';

-- Centros poblados de Catacaos como referencia para el registro (sin contorno: no son zonas operativas).
INSERT INTO public.zones (name, city, center_lat, center_lng) VALUES
  ('Monte Sullón', 'Catacaos', -5.272246, -80.678427),
  ('Narihualá', 'Catacaos', -5.293554, -80.687061),
  ('Simbilá', 'Catacaos', -5.246272, -80.650173),
  ('La Legua', 'Catacaos', -5.235042, -80.657788),
  ('Pedregal Grande', 'Catacaos', -5.306419, -80.685183),
  ('Pedregal Chico', 'Catacaos', -5.300592, -80.693312),
  ('La Campiña', 'Catacaos', -5.298001, -80.683393),
  ('Viduque', 'Catacaos', -5.252756, -80.664497),
  ('Mocará', 'Catacaos', -5.301320, -80.705900),
  ('Paredones', 'Catacaos', -5.268820, -80.704060),
  ('Monte Castillo', 'Catacaos', -5.279170, -80.713070),
  ('Cumbibira', 'Catacaos', -5.267510, -80.736990),
  ('San Jacinto', 'Catacaos', -5.247610, -80.670560),
  ('Dos Ánimas', 'Catacaos', NULL, NULL)
ON CONFLICT (name) DO NOTHING;

-- Vecino nuevo: su zona sale de su ubicación; si no la mandó, del sector que eligió; si no, Catacaos.
-- Reemplaza la versión de 0025, que forzaba Castilla.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, pg_temp AS $$
DECLARE
  v_full_name TEXT;
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
  v_meta_zone TEXT := NEW.raw_user_meta_data->>'zone_id';
  v_zone UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(split_part(NEW.email, '@', 1)), ''),
    'Vecino'
  );

  BEGIN
    v_lat := NULLIF(NEW.raw_user_meta_data->>'location_lat', '')::DOUBLE PRECISION;
    v_lng := NULLIF(NEW.raw_user_meta_data->>'location_lng', '')::DOUBLE PRECISION;
  EXCEPTION WHEN OTHERS THEN
    v_lat := NULL; v_lng := NULL;
  END;
  v_zone := public.fn_zona_por_ubicacion(v_lat, v_lng);

  IF v_zone IS NULL AND v_meta_zone ~* '^[0-9a-f-]{36}$' THEN
    -- El sector elegido: si es un distrito se usa tal cual; si es un centro poblado, el distrito que lo contiene.
    SELECT CASE WHEN z.boundary IS NOT NULL THEN z.id ELSE public.fn_zona_por_ubicacion(z.center_lat, z.center_lng) END
      INTO v_zone FROM public.zones z WHERE z.id = v_meta_zone::uuid;
  END IF;

  v_zone := COALESCE(v_zone, (SELECT z.id FROM public.zones z WHERE z.name = 'Catacaos'));

  INSERT INTO public.users (
    id, full_name, avatar_url, zone_id, status,
    is_anonymous_by_default, emergency_role, created_at, updated_at
  ) VALUES (
    NEW.id, v_full_name, NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), ''), v_zone,
    'active', false, false, NOW(), NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name, zone_id = EXCLUDED.zone_id, updated_at = NOW();

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Aviso en public.handle_new_user() para el usuario %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

-- La validación del registro (0026) acepta cualquier distrito atendido, no solo Castilla.
CREATE OR REPLACE FUNCTION public.fn_validar_ubicacion_castilla()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
BEGIN
  v_lat := NULLIF(NEW.raw_user_meta_data->>'location_lat', '')::DOUBLE PRECISION;
  v_lng := NULLIF(NEW.raw_user_meta_data->>'location_lng', '')::DOUBLE PRECISION;
  IF v_lat IS NOT NULL AND v_lng IS NOT NULL AND public.fn_zona_por_ubicacion(v_lat, v_lng) IS NULL THEN
    RAISE EXCEPTION 'La ubicación debe estar dentro de Catacaos o de otro distrito atendido.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

-- =====================================================================
-- 2. REPORTES: CATEGORÍA, NIVEL DE AGUA Y HORA DE CAPTURA
-- =====================================================================
ALTER TABLE public.vulnerability_reports
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'otro'
    CHECK (category IN ('persona_atrapada', 'vivienda_riesgo', 'calle_inundada', 'desague_colapsado', 'sin_agua', 'otro')),
  ADD COLUMN IF NOT EXISTS water_level TEXT
    CHECK (water_level IN ('bajo_rodilla', 'rodilla', 'cintura', 'pecho')),
  -- Cuándo lo capturó el vecino (puede ser antes de created_at si se envió sin señal y se sincronizó luego).
  ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_vulnerability_reports_activos_categoria
  ON public.vulnerability_reports (zone_id, category) WHERE status = 'activo';

-- reported_at no puede venir del futuro ni de antes de la vida útil del reporte (6 h, ver 0032).
CREATE OR REPLACE FUNCTION public.fn_normalizar_reported_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.reported_at := LEAST(GREATEST(COALESCE(NEW.reported_at, now()), now() - interval '6 hours'), now());
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_normalizar_reported_at ON public.vulnerability_reports;
CREATE TRIGGER trg_normalizar_reported_at
  BEFORE INSERT ON public.vulnerability_reports
  FOR EACH ROW EXECUTE FUNCTION public.fn_normalizar_reported_at();

-- Minutos sin voluntarios antes de re-avisar a la zona. Misma tabla en src/i18n/labels.ts.
CREATE OR REPLACE FUNCTION public.fn_minutos_escalamiento(p_category TEXT, p_water_level TEXT)
RETURNS INTEGER LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_category
    WHEN 'persona_atrapada' THEN 5
    WHEN 'vivienda_riesgo' THEN 10
    WHEN 'calle_inundada' THEN CASE WHEN p_water_level IN ('cintura', 'pecho') THEN 15 ELSE 45 END
    WHEN 'desague_colapsado' THEN 30
    WHEN 'sin_agua' THEN 60
    ELSE 15
  END;
$$;

-- =====================================================================
-- 3. ESCALAMIENTO POR PRIORIDAD (reemplaza el de 0036: 15 min para todo)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.fn_escalar_reportes_sin_atender()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r RECORD; n INTEGER := 0;
BEGIN
  FOR r IN
    UPDATE public.vulnerability_reports v SET escalated_at = now()
     WHERE v.status = 'activo' AND v.expires_at > now() AND v.escalated_at IS NULL
       AND COALESCE(v.reported_at, v.created_at)
           < now() - make_interval(mins => public.fn_minutos_escalamiento(v.category, v.water_level))
       AND NOT EXISTS (SELECT 1 FROM public.report_responders rr WHERE rr.report_id = v.id)
    RETURNING v.id, v.zone_id, v.description, v.category
  LOOP
    n := n + 1;
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'reporte_escalado',
           jsonb_build_object('report_id', r.id, 'description', left(r.description, 140),
                              'category', r.category, 'urgent', true)
      FROM public.users u WHERE u.zone_id = r.zone_id;
  END LOOP;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.fn_escalar_reportes_sin_atender() FROM PUBLIC, anon, authenticated;

-- Cada minuto (antes cada 2): una persona atrapada no puede esperar 7 minutos al aviso.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'escalar_reportes_sin_atender';
  PERFORM cron.schedule('escalar_reportes_sin_atender', '* * * * *', 'SELECT public.fn_escalar_reportes_sin_atender()');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron no disponible (%); el escalamiento automático no correrá.', SQLERRM;
END $$;

-- Aviso al crear: lleva la categoría y es urgente para todos si hay una vida o una casa en riesgo.
CREATE OR REPLACE FUNCTION public.fn_notificar_nuevo_reporte()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.status = 'activo' AND NEW.zone_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'reporte_emergencia',
           jsonb_build_object('report_id', NEW.id, 'description', left(NEW.description, 140),
                              'needs', to_jsonb(NEW.needs), 'category', NEW.category, 'water_level', NEW.water_level,
                              'urgent', (u.emergency_role OR u.is_admin OR NEW.category IN ('persona_atrapada', 'vivienda_riesgo')))
      FROM public.users u
     WHERE u.zone_id = NEW.zone_id AND u.id IS DISTINCT FROM NEW.reporter_user_id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo notificar el reporte %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

-- =====================================================================
-- 4. ALERTAS TEMPRANAS (SENAMHI)
-- =====================================================================
-- SENAMHI no publica una API abierta de avisos: el comité/admin los registra (POST /api/alerts)
-- copiando el aviso oficial. zone_id NULL = aviso para toda la región.
CREATE TABLE IF NOT EXISTS public.weather_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID REFERENCES public.zones(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('amarillo', 'naranja', 'rojo')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 5 AND 140),
  description TEXT CHECK (char_length(description) <= 1000),
  source TEXT NOT NULL DEFAULT 'SENAMHI' CHECK (char_length(source) <= 60),
  source_url TEXT CHECK (char_length(source_url) <= 300),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until TIMESTAMPTZ NOT NULL,
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (valid_until > valid_from)
);
CREATE INDEX IF NOT EXISTS idx_weather_alerts_vigentes ON public.weather_alerts (zone_id, valid_until DESC);

ALTER TABLE public.weather_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS weather_alerts_leer ON public.weather_alerts;
CREATE POLICY weather_alerts_leer ON public.weather_alerts FOR SELECT TO authenticated
  USING (zone_id IS NULL OR zone_id = (SELECT u.zone_id FROM public.users u WHERE u.id = auth.uid()));
GRANT SELECT ON public.weather_alerts TO authenticated;

-- Naranja o roja: aviso urgente a cada vecino de la zona (o de todas, si es regional).
-- El push al celular lo envía el backend al crear la alerta.
CREATE OR REPLACE FUNCTION public.fn_notificar_alerta_temprana()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.level IN ('naranja', 'rojo') AND NEW.valid_until > now() THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'sistema',
           jsonb_build_object('kind', 'alerta_temprana', 'alert_id', NEW.id, 'level', NEW.level,
                              'title', NEW.title, 'source', NEW.source, 'urgent', true)
      FROM public.users u
     WHERE NEW.zone_id IS NULL OR u.zone_id = NEW.zone_id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo avisar la alerta %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notificar_alerta_temprana ON public.weather_alerts;
CREATE TRIGGER trg_notificar_alerta_temprana
  AFTER INSERT ON public.weather_alerts
  FOR EACH ROW EXECUTE FUNCTION public.fn_notificar_alerta_temprana();

-- =====================================================================
-- 5. ALBERGUES
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.shelters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) <= 140),
  address TEXT CHECK (char_length(address) <= 200),
  lat NUMERIC(9,6) NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng NUMERIC(9,6) NOT NULL CHECK (lng BETWEEN -180 AND 180),
  capacity INTEGER CHECK (capacity >= 0),
  occupancy INTEGER NOT NULL DEFAULT 0 CHECK (occupancy >= 0),
  status TEXT NOT NULL DEFAULT 'abierto' CHECK (status IN ('abierto', 'lleno', 'cerrado')),
  services TEXT[] NOT NULL DEFAULT '{}',
  phone TEXT CHECK (char_length(phone) <= 20),
  -- true = punto de ejemplo para la demo, no habilitado oficialmente por la municipalidad.
  is_simulated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (zone_id, name)
);

ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shelters_leer ON public.shelters;
CREATE POLICY shelters_leer ON public.shelters FOR SELECT TO authenticated
  USING (zone_id = (SELECT u.zone_id FROM public.users u WHERE u.id = auth.uid()));
GRANT SELECT ON public.shelters TO authenticated;

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.shelters;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.shelters
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- Albergues SIMULADOS en locales reales de Catacaos (OpenStreetMap). Reemplázalos por los oficiales.
INSERT INTO public.shelters (zone_id, name, address, lat, lng, capacity, occupancy, status, services, is_simulated)
SELECT z.id, v.name, v.address, v.lat, v.lng, v.capacity, v.occupancy, v.status, v.services, true
  FROM public.zones z,
  (VALUES
    ('Coliseo Edilberto «Pirilo» Gómez', 'Catacaos Centro', -5.264580, -80.671200, 300, 120, 'abierto', ARRAY['agua', 'alimentos', 'primeros_auxilios', 'banos']),
    ('COAR Piura', 'Av. Ramón Castilla, Catacaos', -5.264000, -80.662860, 250, 60, 'abierto', ARRAY['agua', 'alimentos', 'camas', 'banos']),
    ('I.E. San Juan Bautista', 'Catacaos Centro', -5.265630, -80.673190, 150, 150, 'lleno', ARRAY['agua', 'banos']),
    ('I.E. Almirante Miguel Grau', 'Pueblo Nuevo de Catacaos', -5.260660, -80.675410, 150, 40, 'abierto', ARRAY['agua', 'alimentos', 'banos']),
    ('I.E. 14036 San Miguel Arcángel', 'Monte Sullón, Catacaos', -5.274560, -80.682720, 120, 35, 'abierto', ARRAY['agua', 'primeros_auxilios', 'banos']),
    ('I.E. Nuestra Señora del Carmen', 'La Legua, Catacaos', -5.233620, -80.658220, 100, 20, 'abierto', ARRAY['agua', 'banos']),
    ('I.E. N.° 14031', 'Simbilá, Catacaos', -5.244220, -80.649800, 100, 15, 'abierto', ARRAY['agua', 'banos']),
    ('I.E. N.° 14041', 'Narihualá, Catacaos', -5.291080, -80.687330, 100, 10, 'abierto', ARRAY['agua', 'alimentos']),
    ('I.E. Genaro Martínez Silva', 'Pedregal Grande, Catacaos', -5.308120, -80.689690, 120, 30, 'abierto', ARRAY['agua', 'alimentos', 'banos']),
    ('I.E. Dr. Bonifacio Briceño Rentería', 'Monte Castillo, Catacaos', -5.279090, -80.712920, 80, 0, 'abierto', ARRAY['agua'])
  ) AS v(name, address, lat, lng, capacity, occupancy, status, services)
 WHERE z.name = 'Catacaos'
ON CONFLICT (zone_id, name) DO NOTHING;

-- Aviso SIMULADO con el contexto real de la emergencia (se repite solo si no hay uno vigente).
INSERT INTO public.weather_alerts (zone_id, level, title, description, source, valid_from, valid_until)
SELECT z.id, 'naranja',
       'Lluvias de fuerte intensidad en Catacaos',
       'Se esperan acumulados que podrían superar los 100 mm. Riesgo de inundación de calles y viviendas, colapso de desagüe y cortes de agua potable. Ten lista tu mochila de emergencia y ubica tu albergue más cercano.',
       'SENAMHI (simulado)', now(), now() + interval '48 hours'
  FROM public.zones z
 WHERE z.name = 'Catacaos'
   AND NOT EXISTS (SELECT 1 FROM public.weather_alerts a WHERE a.zone_id = z.id AND a.valid_until > now());

-- =====================================================================
-- CÓMO SUMAR UN DISTRITO (ej. Veintiséis de Octubre)
-- =====================================================================
-- 1. INSERT INTO public.zones (name, city, center_lat, center_lng, boundary)
--    VALUES ('Veintiséis de Octubre', 'Piura', <lat>, <lng>, '[[lng,lat], ...]'::jsonb);
--    (contorno de OpenStreetMap: nominatim.openstreetmap.org/search?q=...&polygon_geojson=1)
-- 2. Agrega el mismo contorno a SERVICE_AREAS en src/utils/geo.ts y backend/src/utils/serviceArea.ts.
-- 3. Carga sus albergues en public.shelters. Los vecinos que se registren o guarden su ubicación
--    allí quedan solos en esa zona; reportes, alertas y voluntarios ya se filtran por zona.
