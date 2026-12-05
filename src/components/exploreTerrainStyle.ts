import type {ExpressionSpecification,StyleSpecification} from 'maplibre-gl'

export const oceanColor='#88c5d4'
export const landColor='#f6f0e4'
export const worldOverviewUrl='/travel-map/world-overview.geojson'
const elevationAttribution='<a href="https://mapterhorn.com/attribution/">Elevation sources</a>'
const cityNames:ExpressionSpecification=['coalesce',['get','name_en'],['get','name']]

export const exploreTerrainStyle:StyleSpecification={
  version:8,
  name:'Explore terrain',
  glyphs:'https://fonts.maptoolkit.org/{fontstack}/{range}.pbf',
  sources:{
    overview:{type:'geojson',data:worldOverviewUrl},
    mtk:{type:'vector',url:'https://tiles.maptoolkit.org/mtk.json'},
    landcover:{type:'raster',url:'https://tiles.maptoolkit.org/naturalearth.json',tileSize:512},
    elevation:{
      type:'raster-dem',
      url:'https://tiles.maptoolkit.org/terrainrgb.json',
      encoding:'terrarium',
      tileSize:512,
      maxzoom:12,
      attribution:elevationAttribution
    }
  },
  layers:[
    {id:'ocean-base',type:'background',paint:{'background-color':oceanColor}},
    {
      id:'world-land',type:'fill',source:'overview',
      paint:{'fill-color':landColor,'fill-antialias':false}
    },
    {
      id:'land',type:'fill',source:'mtk','source-layer':'natural',minzoom:3,
      filter:['==',['get','type'],'land'],
      paint:{'fill-color':landColor,'fill-antialias':false}
    },
    {
      id:'regional-landcover',type:'raster',source:'landcover',minzoom:1.5,maxzoom:11,
      paint:{
        'raster-opacity':['interpolate',['linear'],['zoom'],1.5,0,2.5,0.75,3.5,0.9,6,0.65,11,0],
        'raster-saturation':0.27,'raster-brightness-min':0.03,'raster-fade-duration':160
      }
    },
    {
      id:'vegetation',type:'fill',source:'mtk','source-layer':'natural',minzoom:4,
      filter:['in',['get','type'],['literal',['wood','farmland','wetland','scrub','fell','sand','rock','ice']]],
      paint:{
        'fill-antialias':false,
        'fill-opacity':['interpolate',['linear'],['zoom'],4,0.4,7,0.85,10,1],
        'fill-color':['match',['get','type'],
          'wood','#b0cbb5','farmland','#d6ddbb','wetland','#bad7ce','scrub','#c8d6b6',
          'fell','#d8ddc4','sand','#eee2ca','rock','#e7dfd0','ice','#f7faf9',landColor]
      }
    },
    {
      id:'relief',type:'hillshade',source:'elevation',minzoom:4,
      paint:{
        'hillshade-shadow-color':'#625f50',
        'hillshade-highlight-color':'#fffdf3',
        'hillshade-accent-color':'#b6ada0',
        'hillshade-illumination-direction':315,
        'hillshade-exaggeration':['interpolate',['linear'],['zoom'],4,0.03,6,0.23,10,0.36,15,0.22]
      }
    },
    {
      id:'surface-water',type:'fill',source:'mtk','source-layer':'water',
      filter:['all',['==',['geometry-type'],'Polygon'],['!=',['get','intermittent'],1]],
      paint:{'fill-color':oceanColor}
    },
    {
      id:'rivers',type:'line',source:'mtk','source-layer':'water',minzoom:5,
      filter:['all',['==',['geometry-type'],'LineString'],['!=',['get','crossing'],'tunnel']],
      paint:{'line-color':'#79b5c8','line-opacity':0.85,
        'line-width':['interpolate',['linear'],['zoom'],5,0.5,11,1.6,15,3]}
    },
    {
      id:'major-roads',type:'line',source:'mtk','source-layer':'road',minzoom:7,
      filter:['in',['get','type'],['literal',['primary','trunk','motorway']]],
      paint:{'line-color':'#e1c99c','line-opacity':0.85,
        'line-width':['interpolate',['linear'],['zoom'],7,0.5,11,1,15,3]}
    },
    {
      id:'province-lines',type:'line',source:'mtk','source-layer':'admin',minzoom:4,
      filter:['all',['in',['get','admin_level'],['literal',[3,4]]],['==',['get','maritime'],0]],
      paint:{'line-color':'#6e776d','line-opacity':0.68,'line-width':0.65,'line-dasharray':[2,2]}
    },
    {
      id:'country-lines',type:'line',source:'mtk','source-layer':'admin',
      filter:['all',['==',['get','admin_level'],2],['==',['get','maritime'],0],['==',['get','disputed'],0]],
      paint:{'line-color':'#4d5f56','line-opacity':0.86,
        'line-width':['interpolate',['linear'],['zoom'],0,0.5,4,0.95,9,1.6]}
    },
    {
      id:'disputed-lines',type:'line',source:'mtk','source-layer':'admin',minzoom:2,
      filter:['all',['==',['get','admin_level'],2],['==',['get','maritime'],0],['==',['get','disputed'],1]],
      paint:{'line-color':'#4d5f56','line-opacity':0.72,'line-width':0.9,'line-dasharray':[3,2]}
    },
    {
      id:'countries',type:'symbol',source:'mtk','source-layer':'place_label',
      filter:['all',['==',['geometry-type'],'Point'],['==',['get','category'],'country'],['<=',['get','rank'],2]],
      layout:{
        'text-field':cityNames,'text-font':['Rosario Bold'],'text-size':['interpolate',['linear'],['zoom'],0,10,5,14,8,19],
        'text-letter-spacing':0.12,'text-padding':8,'text-transform':'uppercase','text-max-width':10
      },
      paint:{'text-color':'#45564d','text-halo-color':'#fcf8ec','text-halo-width':1.3}
    },
    {
      id:'cities',type:'symbol',source:'mtk','source-layer':'place_label',minzoom:2.75,
      filter:['all',['==',['geometry-type'],'Point'],['in',['get','category'],['literal',['capital','big_place','small_place']]],
        ['step',['zoom'],['<=',['get','rank'],5],4,['<=',['get','rank'],10],7,['<=',['get','rank'],20],10,true]],
      layout:{
        'symbol-sort-key':['get','rank'],'text-field':cityNames,'text-font':['Rosario Regular'],
        'text-size':['interpolate',['linear'],['zoom'],2.75,9,5,12,10,15],'text-padding':5
      },
      paint:{'text-color':'#243c46','text-halo-color':'#fcfafa','text-halo-width':1.1}
    }
  ]
}
