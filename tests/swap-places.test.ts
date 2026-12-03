import { expect,test } from 'vitest';
import { swapPlaces,swapPlacesLine } from '../src/shared/runner-list.js';
// Plan piece 1: a wristband clash on Correct number offers a swap of the two children's places.
test('swapPlaces exchanges two placed wristbands and nothing else; an unplaced child cannot swap',()=>{
  expect(swapPlaces([2011,2020,2031,2040],2011,2040)).toEqual([2040,2020,2031,2011]);
  expect(swapPlaces([2011,2020,2031],2011,2099)).toBeNull();
  expect(swapPlaces([2011,2020],2011,2011)).toBeNull();
  expect(swapPlacesLine(2011,2040)).toBe("2011 takes 2040's place and time, and 2040 takes 2011's");
});
