

function Extinction(alt) {
    //var alt;			// altitude in degrees
    var index;			// index into extinction arrays (calc from alt)
    var frac;			// left over amount to interpolate
    var Rval, Gval, Bval;	// extinction values
    var airmass;

	/*
    // extinction values from Al Kelly's web site
    var RExt = new Array (1.000, 1.000, 1.001, 1.003, 1.005, 1.009, 1.013, 1.018,
                          1.025, 1.034, 1.046, 1.063, 1.085, 1.118, 1.170, 1.263, 0);
    var GExt = new Array (1.000, 1.001, 1.002, 1.006, 1.010, 1.017, 1.025, 1.036, 
                          1.050, 1.068, 1.092, 1.125, 1.172, 1.242, 1.356, 1.574, 0);
    var BExt = new Array (1.000, 1.001, 1.003, 1.008, 1.014, 1.024, 1.035, 1.050, 
                          1.070, 1.097, 1.132, 1.180, 1.249, 1.356, 1.535, 1.892, 0);
	
	
   // extinction values from Al Kelly's web site - normalised to Red, and converted to RGB values
    var RExt = new Array (255, 255, 255, 254, 254, 253, 252, 250,
                          249, 247, 244, 240, 235, 228, 218, 202, 0);
    var GExt = new Array (255, 255, 255, 254, 254, 253, 252, 251, 
                          249, 247, 244, 241, 236, 230, 220, 205, 0);
    var BExt = new Array (255, 255, 254, 254, 253, 251, 250, 247, 
                          244, 240, 236, 230, 222, 210, 194, 170, 0);
	*/
	
	// Opacity varies from 0 to 100
	var RExt = new Array (0, 0, 0, 1, 2, 4, 6, 9, 12, 16, 21, 29, 38, 51, 70, 100, 0)

    // some error checking...
    if (alt < 15) alt = 15;
    if (alt > 90) alt = 90;

    // calculate table index
    frac = (90.0 - alt) / 5.0;
    index = Math.floor(frac);
    frac -= index;

    // get interpolated extinctions
    Rval = RExt[index] + ((RExt[index + 1] - RExt[index]) * frac);
    //Gval = GExt[index] + ((GExt[index + 1] - GExt[index]) * frac);
    //Bval = BExt[index] + ((BExt[index + 1] - BExt[index]) * frac);
    
	// round off
	Rval = Math.round(Rval);
	//Gval = Math.round(Gval);
	//Bval = Math.round(Bval);
	
    // calculate airmass
    airmass = Math.round((1.0 / Math.sin(alt * Math.PI / 180.0)) * 100.0) / 100.0;

    // passback the results
    return new Array (Rval, airmass);
}
