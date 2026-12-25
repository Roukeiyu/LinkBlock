import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';
import { sceneMusicStem } from '../src/avg/music';
import { LEVELS, artworkRevision } from '../src/levels';

const TACHIE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TACHIE_OUTFIT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TACHIE_MONSTER_OUTFIT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const TACHIE_CARD_COUNT = TACHIE_LEVELS.length + TACHIE_OUTFIT_LEVELS.length * 2;
/** Formal CG cards currently installed under public/cg: Chapters 1–9, 11–13, and 16–17. Chapter 12 has the hidden pair only. */
const FORMAL_CG_CHAPTERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 16, 17] as const;
const FORMAL_CG_SCENES = ['meet', 'gift', 'hidden'] as const;
const FORMAL_CG_SCENES_BY_CHAPTER = Object.fromEntries(
  FORMAL_CG_CHAPTERS.map(chapter => [chapter, chapter === 12 ? (['hidden'] as const) : FORMAL_CG_SCENES]),
) as Record<(typeof FORMAL_CG_CHAPTERS)[number], readonly (typeof FORMAL_CG_SCENES)[number][]>;
const FORMAL_CG_BASE_FILES = FORMAL_CG_CHAPTERS.flatMap(chapter => FORMAL_CG_SCENES_BY_CHAPTER[chapter].map(scene => `cg/${chapter}/${scene}-monster.webp`));
const FORMAL_CG_CARD_COUNT = FORMAL_CG_BASE_FILES.length;
/** Each formal CG card shows a base preview and a locked differential preview. */
const FORMAL_CG_IMAGE_COUNT = FORMAL_CG_CARD_COUNT * 2;
const FORMAL_CG_PREVIEW_COUNT = FORMAL_CG_IMAGE_COUNT;
const FIRST_SET_TACHIE: Record<string, string> = {
  '1-human.webp': '8f26c472e0e7b305756a1517f59037a363f2313b9d9776008729cbb5e8b30e00',
  '1-monster.webp': 'e7e753f1ac416bcfa18b037fd55d26cb9893ae12a06e36ef83b438b8180e353c',
  '2-human.webp': '77629f4e79c79cd9557bf9455142cff9fdec628f8ac30942de1916d0760952ec',
  '2-monster.webp': '4ba64739fbad0611e66c2397e0c54cb743585e47a6fd50585cf8ba0f9e14e95b',
  '3-human.webp': '6c6df0c5dc27ba53bcb8cd8f14dcce4efe0fa8b7a7e8ec36b4381f22d39f3159',
  '3-monster.webp': 'f90b0c54c7aab2b0b2ed13cc17c012bf737e8d57f9a05d3141036059fede0f76',
  '4-human.webp': '866ac6dae76144c6f6d7b4728ca730402f741121d9a988b88f74fb31ab14981e',
  '4-monster.webp': '004ecc9942b8c32ca3c4ee48dd695efeddc7b2bb37c8cee860fe178ac8e80cd7',
  '5-human.webp': '67892a01afd1b128b427f416faa3092d2b6ab467640698cb8ec814b0470b0118',
  '5-monster.webp': '4e1370233aef899939cd3c72dde1d5741c8381021449f2d289ad1100a676c174',
  '6-human.webp': 'd8f897504dd8e4ecd138ca1246c471cea29f5e376b0c47a616e85b3f9d6d9be4',
  '6-monster.webp': '30f653de2769f3a48c8164e4e0ed4c0c5fdc181605119a05e899003943630956',
  '7-human.webp': 'd1f4f1d8dd5073b6306bdc3e729a8bcefd25fb6dea4e5f122b866fa49cbab207',
  '7-monster.webp': '510f0696e22a38f2d7a0ff29851592e4060db6b4b79013d93f55ba2733fec223',
  '8-human.webp': '5c716228d1bb1356bd875f58a89c1077066dd8bb3fb8e3a05846d73dac392713',
  '8-monster.webp': '2b2658aa12a94c338971fe2ca575e225a87c8ce23d19d02ccd995869edf1a252',
  '9-human.webp': 'b3354e94e777a39ec6fd3252e2aa697403d92f2149165cff85d8b17a255254b0',
  '9-monster.webp': '5c3ebacb781f47cf96a5af7c69d643c17e2613267ae3ab727c62d860ecf57152',
  '10-human.webp': '5640eebb5190673803eece36c8bd745bc32bf025385e1182a9f679374781ba22',
  '10-monster.webp': 'ff264955ea9d5756c65036035836e46b970921325017daa7a6264ffacc304f74',
  '11-human.webp': '9d9766bdd95ec8124a36e6c885fad1808f320440df9d75848beee19435a77f1e',
  '11-monster.webp': 'ebff709c2bc46e7ce5fa5dcb1b9c87fa56826c9e6a4c0fcd10f99cfac2b9025e',
  '12-human.webp': 'a4bf0cd231a52544ac1890cb1ff1e4f0dd1a616c1b287ae50dea7bea267838ab',
  '12-monster.webp': 'd97a79febd430f7047d3ebf3ca876799f31651e239d610fe1871c21c4c041930',
  '13-human.webp': 'e4faeff56a84dc6a210f94362ef7f7dfcd477470c80e487623b409abfe5be32a',
  '13-monster.webp': '9277dde79ef4ebfd2ca68db57894dcf27c459b289ee2ed5b75ff0f6b3e83880c',
  '14-human.webp': 'e6a13bdb31760d1e405830ba8efff5146d12bd0a4bb6a467351c00d5bf7f8b92',
  '14-monster.webp': 'bdd39a39118eceaed7c1844866b34e55875e272caca65fd6697b57d2e979f659',
  '15-human.webp': 'd5775188a8118fcf55c7b8c097c10e4da8b42c11de947c5bd1950d14f2adf382',
  '15-monster.webp': '683b8b854a38b0addcfeb15aaa5fe2c2a8cb7173524f5f9afa456eb91f965c43',
  '16-human.webp': '61f66d5b610bd0362b3ed9d476143e896b61de88dd4230614cc4587808e6b5ae',
  '16-monster.webp': '0b657e2eed5e8e6189b024cf8943e18582dce8bc741bef8c8276320804e37f2a',
  '17-human.webp': 'afb6f802b6072e0be8fbc1c69e761b391b065f6aa4b5ec0615638937cb49f4de',
  '17-monster.webp': 'ff22636c5bb6c071463434f4814422c701434f4163da44771db270171a8c23ac',
  '18-human.webp': '35b4135451f5f8e5a287385aa95176adf39db91eaf70a7ecc51b9e36d073de50',
  '18-monster.webp': 'e82bc7c597980d874daac7b7a753ee4535d97be8f663df6def9f68304ae34d9e',
  '19-human.webp': '97853eb3fca6ad29a786788ff47336a0d29529008a5a3ce9ee4c767e11cc9f12',
  '19-monster.webp': '388790fe70d1575c1b95183aa76891a5e37897dc0f946e47c05bd2a3d49720c2',
  '20-human.webp': '5f66ac825836da5e068a89c58ee0f3a22044b7157c27cb177f28da8f36d7164a',
  '20-monster.webp': '60a7ab3a0ef411e42bf397f36a1edb069b14a78a20126be1d9f929c0596285b3',
};
const OUTFIT_TACHIE: Record<string, string> = {
  '1-human-ninety.webp': '6250b9ec5d16127bb471e08a08755a560ff7a7803bfcf27dc0167d53fbda0bab',
  '1-human-perfect.webp': 'a72a9c2976e6e450191c2f48a60ba5480e12619891030851175caf132e62ae78',
  '2-human-ninety.webp': '1936b96245cf00f822d0fb402a106fe398d623b369a7006e8ee8659cbc69c1a5',
  '2-human-perfect.webp': '2014364a435426cee87da71aa025f204300d7602ce5a18f8c37ed4723cdfeda5',
  '3-human-ninety.webp': 'c577dfd2437113d21acda2612b73842d74404c7b06838e24151b34ac5b33562c',
  '3-human-perfect.webp': '8d03fafa96003c6e0b7b89c2813aeff955a3281fa93e5b1f256c67592fc67e0d',
  '4-human-ninety.webp': 'ef43f4bcb4f3c68946d0497072628ae22135110746a0d42d6425fab8716d10d2',
  '4-human-perfect.webp': '9ed696ec246cb82e714b3ab63a7925286e44643f28978acba045cd7fce4b8b84',
  '5-human-ninety.webp': 'a1ceab0b27a6055d61ec630df4d109d838e97b57900519bbef651b2166bd8ad9',
  '5-human-perfect.webp': 'a0ce17ec6319003f68098013e31fb92e252e034a8fafe36f9a2e2bad1f257b1f',
  '6-human-ninety.webp': 'bb34520925f0bf5bed473ab5092dbcab0f0588a094e32b16c8f2c010e8852981',
  '6-human-perfect.webp': 'b0c283b81fbb190af8c85e74d902afcf9415bc3f832595fc70c32086ffb09194',
  '7-human-ninety.webp': 'eab298332e0a7826949174b14649537f7403fbe692e8b3316934f7a07465e19d',
  '7-human-perfect.webp': '7a2dd4cdda942a0084f2b39bc91277f44c47e5e920ef91ec37a9ba7b2f818ef3',
  '8-human-ninety.webp': 'd4eb5a273af2938f3721075794c701a22ccd86dbdc1a0b8bed94ef3770672cb0',
  '8-human-perfect.webp': '7838be2bf6b566f548f3fc2ecb8eb2c49fb7a2919474b35f10050ab4bec2d52b',
  '9-human-ninety.webp': '8a0b6c77f5de3f61fe4ca5fecd8ccbafb93745ae8765ae191fe29fad175e7b1e',
  '9-human-perfect.webp': '8c733fcdf933b1a59d9feb490475b6cb54575870690ac57d683e32f4d598073f',
  '10-human-ninety.webp': 'fa550a93d3943761dfc0cc79d3640aa5a68b0c0e756623e2eaa5224baf98377b',
  '10-human-perfect.webp': 'e791d4b3864ee44e6183a228ea44769df2fd2acd2efd07ed02d7e3d63c456ae5',
  '11-human-ninety.webp': 'a430c9354646af65b483179030cc7e4a69c7d473a975bb6f76edab6b07da2ceb',
  '11-human-perfect.webp': 'a3d13c89d8727de7c535a59c0bf7f02d38643b064ada8a7b0a87de1bf2d273fe',
  '12-human-ninety.webp': '449ae6dcba03b5fd31d2b0518e567dad93b050c6e0407694836813a028e067e9',
  '12-human-perfect.webp': '61253bce55d5bcedeb7f4b02bc3558bead273fe7ec8c7ade2f82f7fc155912bc',
  '13-human-ninety.webp': '450fcfb43ca121f8c28ef165642689af2b73a8499be98959fa57b2847c3c9577',
  '13-human-perfect.webp': '7eb6571f6dbafb71b93e1db00e7f42b20038717be96a826cbd8ab1d82cccf6a0',
  '14-human-ninety.webp': '55b7112cc6761e6331187e2f4bf37ee002d0889ec8f106b9e6c87454f5f3937a',
  '14-human-perfect.webp': 'cc852eaaedccc4c47ce6c0c37444d2629c7b900c1a08fb01eb96abbaea6af75e',
  '15-human-ninety.webp': 'e5a46d092d3888f489efa9cc99d72777139fc2ee9352d2fa97565a0a566d048f',
  '15-human-perfect.webp': '5059d38681ee46d3763cc1c19976e9b21f4370636caf96ac0603180cbc44c86f',
  '16-human-ninety.webp': '85ede9146806eed4e9781b1317fefbd65fc8f8cff43e05149e6969a8fd1c601b',
  '16-human-perfect.webp': '699a5f36e9df1e5636a2bc005491c2b79d5a9daa046b6f3e097965642b1bc1f0',
  '17-human-ninety.webp': 'e4cb6935a5abd93252b73906d90f23cdf110ee9f6a1ee36a49dff1c688f239ee',
  '17-human-perfect.webp': '2cb90ea57dc96cd9b2b22f69f8468262142cb08206be60e49e639a61ec094eb9',
  '18-human-ninety.webp': 'da3f1bed688a970fbabf6c544165c38bc8960f29c6f397de79fe756ea4f7f605',
  '18-human-perfect.webp': 'de6adeae9f01159387db8ff56fe24869aa8b43ff5fdec1b435d6d33249c9250d',
  '19-human-ninety.webp': '79aa2ab43f90e61fea5053598dfbfd8ea1272337a6838ae4355c7a496cee12e5',
  '19-human-perfect.webp': '54b758c7e1c8c9b6160eb673e0bc2ea9d06b8daa064ef685e0af9a371abdcccf',
  '20-human-ninety.webp': 'e4e1fcbab9206c3ab85041ae5b00a90b455dc1a1ade9a7c3b876ae29cf95b680',
  '20-human-perfect.webp': '3de882589f57265115298f4a1ea69eb3c9277507d88b97b86d0ff594df9602da',
};
const MONSTER_OUTFIT_TACHIE: Record<string, string> = {
  '1-monster-ninety.webp': 'c56c2a5f33bb16c6724e5c0c27fb75c805460837af4f65abb0b1878749d45b11',
  '1-monster-perfect.webp': 'b10daaf427af3506e325931b1190ada19d11d5ab4fd1ac007d0e974b4e128031',
  '2-monster-ninety.webp': '3269097a20ba3d6ae71d2f14e455674cafd84d032f468afcf38773ff3b68236c',
  '2-monster-perfect.webp': 'f3f2be69634f1d5f1a95f3b5ba9a9d9d47d77667da7f457e1aa04c80f8299aa8',
  '3-monster-ninety.webp': '0ad235fa24dab2b880c9c79b35a2fa1d46f2d4fcedfb1ca8587f36d7f2b7a1f8',
  '3-monster-perfect.webp': '21aa5ffffb20b4d213a0ce698b67a3abdf0a41bc8c65015214f0a2daf43d0b91',
  '4-monster-ninety.webp': '8acdb20fe23cc0cc3cf2342d633e0ae21e658e2ae062ed72c3e99722362e0178',
  '4-monster-perfect.webp': 'a34534b5a4d756fbba28586f30e23a920419071f86ad5e671fabf23b29bb24cb',
  '5-monster-ninety.webp': 'ad1504c8f91367cf45403241e3c128a38832d1ca99cac17c721fc70ee8f27ad7',
  '5-monster-perfect.webp': '9244cd50fc372f693051cd1eebd56edb3cbf11d40bda3383596edca05c557513',
  '6-monster-ninety.webp': 'e6bbe78aee092dd728d7fa4605ac1cdedcdc200493b4227a5f024c0f27d312b0',
  '6-monster-perfect.webp': '50b679abc7b7d49de53e5d9b0e2911edd9e82e235ed40934444fffec1959ec2a',
  '7-monster-ninety.webp': '27ec1a5a4264ffc5aa39dba3a8fc309e0310d1b50f6f1f3c68cf0f8a231afb44',
  '7-monster-perfect.webp': 'd15aa6a602ad431f4823ac1b4919fe5053cf0d1c9064a30f6307801be81765aa',
  '8-monster-ninety.webp': '5d9543ec3efd0f3ae644e7f1d998b6da9729aa1b4d60499847175bbed1c935cd',
  '8-monster-perfect.webp': '82873046b99e7bd2b1fc2952a41042d309b9bd52a4f55838a596638705d4defb',
  '9-monster-ninety.webp': '673767d786d99f8dd6e1c9379a05d4dc96b778f13e926459c2e5ba6a247395bc',
  '9-monster-perfect.webp': '894f26c3db87b0a55d8269cda7f31f69d6d66a5e13e1e5e7f32f013ee7cc7171',
  '10-monster-ninety.webp': 'f9226c5a448281f560ad4c7636633e5445a8be69f56b328e0da4fa2016797460',
  '10-monster-perfect.webp': 'fa8a27626999456e2133994e8f83f1c935cee43467d6e2f5225baeb0d3f25e4c',
  '11-monster-ninety.webp': '72c057726ef5c0a11a062a6c70b8391c05437f5c98cd883dc4d4d646c7674ca1',
  '11-monster-perfect.webp': 'd572721a72e87a28ac4a94dff42bec6e92d568e7260c60f6f93ce98538ef801d',
  '12-monster-ninety.webp': '9a1f4dae56cdb7975667c351768df1108d82e0892b83e03c62d19e7c46758969',
  '12-monster-perfect.webp': '8aa36c805a8a751b7b5d71449b4d3bee55e7a2f2238abea3c38e263dfb848b81',
  '13-monster-ninety.webp': 'd5325beb63674be247d147cc8a34216d418309d1fd64fb37714197a2ef8e52ae',
  '13-monster-perfect.webp': '539595ed5a6c4dea0c24fb17feecdab2060e34a44b405011893b26ec40722388',
  '14-monster-ninety.webp': 'c494154a787c01fda90900da1120a903c1b03fa14005a5cabf191ed9603fd184',
  '14-monster-perfect.webp': 'eef1a59913cedb6ea217edae3e0f2eb6e2438a09c76eb69aca07ccafa06d4ec0',
  '15-monster-ninety.webp': '82f63b69f5a287600c557ebe89fef2b54b8f46299c34bf1d7654946fe3448ed6',
  '15-monster-perfect.webp': '2516a781091da39d2d78ecd336915d72f7f133e94f51b8f72b17ee775c5fc6a1',
  '16-monster-ninety.webp': '1d627fdc97aa462d55225b5c461cf7ae1d5abc28fcb3e91d77d6853a25b29b32',
  '16-monster-perfect.webp': '594d759100e1b039d67e042697a7e74b1e92ed4855972032b44e0e53415405f7',
  '17-monster-ninety.webp': '5e2b1e45c1cc3304f24218a9efd5d38a57f8499a7dd4964761e37af421019a7d',
  '17-monster-perfect.webp': '8eef0d354396df474c5abeb3a34f7a1ccf55f43cba12e6c71c8c960e95a87a50',
  '18-monster-ninety.webp': '6d75272b64a59ca98dd6f6841617137d7c6e8a4e91e9d799546d7046984d43e5',
  '18-monster-perfect.webp': 'cf5093c42bfedd4c4cf53742c8b710adcb8e215a389ec74a9fddf26eed74adbb',
  '19-monster-ninety.webp': 'f9de7b446f94026d948fd6f0fd8e51e54430640b509ee1810c0273399e6d5b89',
  '19-monster-perfect.webp': '322fb3eeeec57e72cd9cf45ded14ccf5356e05abd550dd8a8095c0dd399b52fe',
  '20-monster-ninety.webp': '4d5949aaf1c433114e5903c079b2f8f669240d0fa4457649e63ffe01e48f1c6a',
  '20-monster-perfect.webp': 'aea3e0f7637a9edc2c64fb215c0a3458db0ddaccdbaf7efe9a9bc5e1e33fb1a4',
};

test('first-set tachie masters stay byte-identical and outfit masters match', () => {
  const dir = resolve('art/review/tachie');
  const names = readdirSync(dir).sort();
  const first = Object.keys(FIRST_SET_TACHIE).sort();
  const outfits = Object.keys(OUTFIT_TACHIE).sort();
  const monsterOutfits = Object.keys(MONSTER_OUTFIT_TACHIE).sort();
  expect(names.filter(name => /^\d+-(human|monster)\.webp$/.test(name))).toEqual(first);
  expect(names.filter(name => /^\d+-human-(ninety|perfect)\.webp$/.test(name))).toEqual(outfits);
  expect(names.filter(name => /^\d+-monster-(ninety|perfect)\.webp$/.test(name))).toEqual(monsterOutfits);
  expect(names).toEqual([...first, ...outfits, ...monsterOutfits].sort());
  const digest = (folder: string, name: string) => createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex');
  for (const [name, hash] of Object.entries(FIRST_SET_TACHIE)) expect(digest(dir, name)).toBe(hash);
  for (const [name, hash] of Object.entries(OUTFIT_TACHIE)) expect(digest(dir, name)).toBe(hash);
  for (const [name, hash] of Object.entries(MONSTER_OUTFIT_TACHIE)) expect(digest(dir, name)).toBe(hash);
  const published = resolve('public/review/tachie');
  for (const name of [...first, ...outfits, ...monsterOutfits]) expect(digest(published, name)).toBe(digest(dir, name));
});

test('avg cutouts stay 864×1152 and widened backgrounds stay 2048×1152', async () => {
  const sharp = (await import('sharp')).default;
  const digest = (folder: string, name: string) => createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex');
  const expectNames = (folder: string, names: string[]) => {
    expect(readdirSync(resolve(folder)).sort()).toEqual([...names].sort());
  };
  const cutouts: string[] = [];
  const backgrounds: string[] = [];
  for (let id = 1; id <= 20; id++) {
    for (const form of ['human', 'monster']) {
      cutouts.push(`${id}-${form}.webp`, `${id}-${form}-ninety.webp`, `${id}-${form}-perfect.webp`);
    }
    backgrounds.push(`${id}-bg-clear.webp`, `${id}-bg-boss.webp`);
  }
  expect(cutouts).toHaveLength(120);
  expect(backgrounds).toHaveLength(40);
  expectNames('art/review/cutouts', [...cutouts, 'protagonist.webp']);
  expectNames('art/review/backgrounds', backgrounds);
  const transparent = async (file: string) => {
    const { data } = await sharp(file).resize(32, 32, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 0) clear++;
    return clear;
  };
  for (const name of cutouts) {
    const master = resolve('art/review/cutouts', name);
    const meta = await sharp(master).metadata();
    expect({ name, width: meta.width, height: meta.height, alpha: meta.hasAlpha }).toEqual({ name, width: 864, height: 1152, alpha: true });
    expect(await transparent(master)).toBeGreaterThan(8);
    expect(digest('public/review/cutouts', name)).toBe(digest('art/review/cutouts', name));
  }
  const protagonistMeta = await sharp(resolve('art/review/cutouts', 'protagonist.webp')).metadata();
  expect({ width: protagonistMeta.width, height: protagonistMeta.height, alpha: protagonistMeta.hasAlpha }).toEqual({ width: 864, height: 1152, alpha: true });
  expect(digest('art/review/cutouts', 'protagonist.webp')).toBe('9974bb7c175ff5e87754555c7a7301ba15fa2c299c7a3f6aedad52e20f56cff3');
  expect(digest('public/review/cutouts', 'protagonist.webp')).toBe(digest('art/review/cutouts', 'protagonist.webp'));
  for (const name of backgrounds) {
    const master = resolve('art/review/backgrounds', name);
    const meta = await sharp(master).metadata();
    expect({ name, width: meta.width, height: meta.height, alpha: meta.hasAlpha }).toEqual({ name, width: 2048, height: 1152, alpha: false });
    expect((meta.width ?? 0) / (meta.height ?? 1)).toBeGreaterThanOrEqual(16 / 9 - 0.01);
    expect(await transparent(master)).toBe(0);
    expect(digest('public/review/backgrounds', name)).toBe(digest('art/review/backgrounds', name));
  }
});

test('expression portraits stay on the normal cutout canvas', async () => {
  const sharp = (await import('sharp')).default;
  const digest = (folder: string, name: string) => createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex');
  const names: string[] = [];
  for (let id = 1; id <= 20; id++) {
    for (const form of ['human', 'monster']) {
      for (const mood of ['soft', 'shy', 'warm', 'tense']) names.push(`${id}-${form}-mood-${mood}.webp`);
    }
  }
  for (const form of ['human', 'monster']) {
    for (const mood of ['soft', 'tense']) names.push(`17-${form}-ninety-mood-${mood}.webp`);
  }
  expect(names).toHaveLength(164);
  const diffName = /^.+-(?:talk(?:-[a-z0-9]+)?|blink)\.webp$/;
  const artNames = readdirSync(resolve('art/review/expressions')).sort();
  const publicNames = readdirSync(resolve('public/review/expressions')).sort();
  expect(artNames.filter(name => !diffName.test(name))).toEqual([...names].sort());
  expect(publicNames).toEqual(artNames);
  for (const name of artNames.filter(name => diffName.test(name))) {
    const meta = await sharp(resolve('art/review/expressions', name)).metadata();
    expect({ name, width: meta.width, height: meta.height, alpha: meta.hasAlpha }).toEqual({ name, width: 864, height: 1152, alpha: true });
    expect(digest('public/review/expressions', name)).toBe(digest('art/review/expressions', name));
  }
  for (const name of names) {
    const master = resolve('art/review/expressions', name);
    const meta = await sharp(master).metadata();
    expect({ name, width: meta.width, height: meta.height, alpha: meta.hasAlpha }).toEqual({ name, width: 864, height: 1152, alpha: true });
    expect(digest('public/review/expressions', name)).toBe(digest('art/review/expressions', name));
    const base = name.replace(/-mood-(?:soft|shy|warm|tense)\.webp$/, '.webp');
    const [portrait, cutout] = await Promise.all([
      sharp(master).ensureAlpha().raw().toBuffer(),
      sharp(resolve('art/review/cutouts', base)).ensureAlpha().raw().toBuffer(),
    ]);
    let alphaDiff = 0;
    for (let i = 3; i < portrait.length; i += 4) if (portrait[i] !== cutout[i]) alphaDiff++;
    if (name.startsWith('17-monster-')) expect(alphaDiff, name).toBeGreaterThan(0);
    else expect(alphaDiff, name).toBe(0);
  }
});

test('red-box retouches use fresh alpha masters and thumbnails', async () => {
  const { default: sharp } = await import('sharp');
  const samples = [['17-monster',430,43,70,245],['17-monster-ninety',542,50,40,160],['17-monster-perfect',522,70,20,160],['19-monster',114,635,245,255],['19-monster',128,641,0,4],['19-monster-perfect',197,558,245,255],['19-monster-perfect',214,545,0,4]] as const;
  for (const [stem,x,y,low,high] of samples) {
    const file = 'review/cutouts/' + stem + '.webp';
    const preview = 'review/previews/' + stem.replace('-', '-cutout-') + '.webp';
    for (const asset of [file, preview]) expect(artworkRevision(asset)).toBe('?v=avg-cutout-r3');
    const pixel = await sharp('art/' + file).extract({ left: x, top: y, width: 1, height: 1 }).ensureAlpha().raw().toBuffer();
    expect(pixel[3]).toBeGreaterThanOrEqual(low);
    expect(pixel[3]).toBeLessThanOrEqual(high);
  }
  expect(artworkRevision('review/cutouts/19-monster-ninety.webp')).toBe('?v=avg-cutout-r2');
});

test('avg review cache keys stay ahead of older preview revisions', () => {
  for (const id of [1, 8, 11, 12, 20]) {
    for (const stem of ['human', 'monster', 'human-ninety', 'monster-perfect']) {
      for (const file of [`review/cutouts/${id}-${stem}.webp`, `review/previews/${id}-cutout-${stem}.webp`]) {
        expect(artworkRevision(file)).toBe('?v=avg-cutout-r2');
        expect(reviewed(file)).toBe(`../${file}?v=avg-cutout-r2`);
      }
    }
    for (const kind of ['clear', 'boss']) {
      for (const file of [`review/backgrounds/${id}-bg-${kind}.webp`, `review/previews/${id}-bg-${kind}.webp`]) {
        expect(artworkRevision(file)).toBe('?v=avg-bg-180');
        expect(reviewed(file)).toBe(`../${file}?v=avg-bg-180`);
      }
    }
  }
  expect(artworkRevision('review/cutouts/protagonist.webp')).toBe('?v=avg-protagonist-1');
  expect(artworkRevision('review/tachie/12-monster.webp')).toBe('?v=tachie-l12-l20');
  expect(artworkRevision('review/previews/8-restored-monster.webp')).toBe('?v=phase2-final');
  expect(artworkRevision('review/previews/11-restored-human.webp')).toBe('?v=phase2-v26');
  expect(artworkRevision('levels/11/v2/restored.webp')).toBe('?v=r9');
});

for (const width of [1280, 390]) {
  test(`phase-two approved artwork and masks use game assets at ${width}px`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => localStorage.setItem('linkblock.review.monster-form', 'true'));
    await page.goto('/review/rewards.html');
    for (let level = 11; level <= 20; level++) {
      await page.locator('#level-filter').selectOption(String(level));
      const cards = page.locator('#levels section:visible figure');
      for (const [index, kind] of ['restored', 'ninety', 'perfect'].entries()) {
        await expect(cards.nth(index).locator('img')).toHaveAttribute('src', reviewed(`review/previews/${level}-${kind}-monster.webp`));
      }
      await cards.first().locator(':scope > button').click();
      for (const [index, kind] of ['restored', 'ninety', 'perfect'].entries()) {
        if (index) await page.locator('#next').click();
        await expect(page.locator('#full')).toHaveAttribute('src', reviewed(`monster/${level}/${kind}.webp`));
        await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed(`monster/${level}/${kind}.webp`), page.url()).href);
      }
      await page.locator('#close').click();
      await cards.first().locator('.mask-button').click();
      await expect(page.locator('#mask-base')).toHaveAttribute('src', reviewed(`monster/${level}/restored.webp`));
      await expect(page.locator('#mask-raw')).toHaveAttribute('src', reviewed(`monster/${level}/mask.png`));
      await page.locator('#mask-close').click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390]) {
  test(`reward image types filter alongside levels and viewer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const types = page.locator('#image-type-filter');
    const visibleCards = page.locator('#levels section:visible figure:visible');
    await expect(visibleCards).toHaveCount(LEVELS.length * 3);
    await types.locator('summary').click();
    await types.getByLabel('临别赠物图').uncheck();
    await types.getByLabel('隐藏亲密图').uncheck();
    await expect(visibleCards).toHaveCount(LEVELS.length);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'clear');
    await page.locator('#level-filter').selectOption('11');
    await expect(visibleCards).toHaveCount(1);
    await types.getByLabel('隐藏亲密图').check();
    await expect(visibleCards).toHaveCount(2);
    await types.locator('summary').click();
    await visibleCards.first().locator('button').first().click();
    await expect(page.locator('#position')).toHaveText('1 / 2');
    await page.locator('#next').click();
    await expect(page.locator('#position')).toHaveText('2 / 2');
    await expect(page.locator('#caption')).toContainText('隐藏亲密');
    await page.locator('#viewer-form-toggle').click();
    await expect(page.locator('#caption')).toContainText('魔物');
    await page.locator('#close').click();
    await types.locator('summary').click();
    await types.getByLabel('完成图', { exact: true }).uncheck();
    await types.getByLabel('隐藏亲密图').uncheck();
    await expect(page.locator('#filter-empty')).toBeVisible();
    await expect(visibleCards).toHaveCount(0);
    await types.getByLabel('临别赠物图').check();
    await expect(page.locator('#filter-empty')).toBeHidden();
    await expect(visibleCards).toHaveCount(1);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'full');
    await page.keyboard.press('Escape');
    await expect(types).not.toHaveAttribute('open', '');
    await page.locator('#level-filter').selectOption('all');
    await expect(visibleCards).toHaveCount(LEVELS.length);
  });
}

for (const width of [1280, 390]) {
  test(`standing portraits filter, persist, and quick-switch at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const types = page.locator('#image-type-filter');
    const preset = page.locator('#type-preset');
    const form = page.locator('#form-toggle');
    const visibleCards = page.locator('#levels figure:visible');
    await expect(types.getByLabel('立绘')).not.toBeChecked();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'true');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('header')).toContainText('第 1–20 章人形另有临别赠物、隐藏亲密立绘');
    await expect(page.locator('header')).toContainText('第 1–20 章魔物形态另有临别赠物、隐藏亲密立绘');
    await expect(page.locator('#levels figure[data-image-type="tachie"]')).toHaveCount(TACHIE_CARD_COUNT);
    await expect(page.locator('#levels figure[data-image-type="tachie"] .mask-button')).toHaveCount(0);
    for (const id of LEVELS.map(level => level.id)) {
      const cards = page.locator(`#levels section[data-level="${id}"] figure[data-image-type="tachie"]`);
      const outfit = TACHIE_OUTFIT_LEVELS.includes(id);
      await expect(cards).toHaveCount(outfit ? 3 : TACHIE_LEVELS.includes(id) ? 1 : 0);
      if (!TACHIE_LEVELS.includes(id)) continue;
      await expect(cards.first().locator('.file')).toHaveText(`review/tachie/${id}-human.webp`);
      await expect(cards.first().locator('figcaption > span').first()).toHaveText('立绘 · 人形');
      if (!outfit) continue;
      const monsterOutfit = TACHIE_MONSTER_OUTFIT_LEVELS.includes(id);
      await expect(cards.nth(1).locator('.file')).toHaveText(`review/tachie/${id}-human-ninety.webp`);
      await expect(cards.nth(1).locator('figcaption > span').first()).toHaveText(monsterOutfit ? '立绘 · 临别赠物 · 人形' : '立绘 · 临别赠物');
      await expect(cards.nth(1).locator('img')).toHaveAttribute('src', reviewed(`review/previews/${id}-tachie-human-ninety.webp`));
      await expect(cards.nth(2).locator('.file')).toHaveText(`review/tachie/${id}-human-perfect.webp`);
      await expect(cards.nth(2).locator('figcaption > span').first()).toHaveText(monsterOutfit ? '立绘 · 隐藏亲密 · 人形' : '立绘 · 隐藏亲密');
      await expect(cards.nth(2).locator('img')).toHaveAttribute('src', reviewed(`review/previews/${id}-tachie-human-perfect.webp`));
    }
    const presetBox = (await preset.boundingBox())!;
    const formBox = (await form.boundingBox())!;
    expect(presetBox.y + presetBox.height).toBeLessThanOrEqual(formBox.y);
    expect(presetBox.x + presetBox.width).toBeCloseTo(width, 0);
    expect(formBox.x + formBox.width).toBeCloseTo(width, 0);

    const plateBox = width === 1280 ? await page.locator('#levels figure[data-image-type="clear"] img').first().evaluate(img => {
      const box = img.getBoundingClientRect();
      const grid = img.closest('.grid')!;
      return {
        width: box.width,
        height: box.height,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      };
    }) : null;
    await preset.getByRole('button', { name: '立绘', exact: true }).click();
    if (plateBox) {
      // A column-width 3:4 portrait is taller than a 3:2 plate, so later headings move.
      const tachieBox = await page.locator('#levels figure[data-image-type="tachie"] img').first().evaluate(img => {
        const box = img.getBoundingClientRect();
        return { width: box.width, height: box.height, aspect: getComputedStyle(img).aspectRatio };
      });
      expect(plateBox.columns).toBe(3);
      expect(plateBox.width / plateBox.height).toBeCloseTo(1.5, 2);
      expect(tachieBox.aspect).toBe('3 / 4');
      expect(tachieBox.width / tachieBox.height).toBeCloseTo(0.75, 2);
      expect(tachieBox.width).toBeCloseTo(plateBox.width, 0);
      expect(tachieBox.height).toBeGreaterThan(plateBox.height * 1.8);
    }
    await expect(form).toHaveAttribute('aria-pressed', 'false');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'false');
    await expect(types.locator('summary')).toHaveText('图片类型：已选 1 项');
    await expect(page.locator('#levels section:visible')).toHaveCount(TACHIE_LEVELS.length);
    await expect(visibleCards).toHaveCount(TACHIE_CARD_COUNT);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'tachie');
    const outfitCards = [
      { preview: 'review/previews/1-tachie-human.webp', full: 'review/tachie/1-human.webp', alt: /立绘 · 人形$/ },
      { preview: 'review/previews/1-tachie-human-ninety.webp', full: 'review/tachie/1-human-ninety.webp', alt: /立绘 · 临别赠物 · 人形$/ },
      { preview: 'review/previews/1-tachie-human-perfect.webp', full: 'review/tachie/1-human-perfect.webp', alt: /立绘 · 隐藏亲密 · 人形$/ },
    ];
    for (const [index, card] of outfitCards.entries()) {
      const img = visibleCards.nth(index).locator('img');
      await expect(img).toHaveAttribute('src', reviewed(card.preview));
      await expect(img).toHaveAttribute('alt', card.alt);
      await expect.poll(() => img.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 432 && image.naturalHeight === 576)).toBe(true);
      const ratio = await img.evaluate(image => {
        const box = image.getBoundingClientRect();
        return box.width / box.height;
      });
      expect(ratio).toBeCloseTo(0.75, 2);
      await expect(visibleCards.nth(index).locator('.dimensions')).toHaveText('864 × 1152');
    }
    await visibleCards.first().locator(':scope > button').click();
    for (const [index, card] of outfitCards.entries()) {
      if (index) await page.locator('#next').click();
      await expect(page.locator('#position')).toHaveText(`${index + 1} / ${TACHIE_CARD_COUNT}`);
      await expect(page.locator('#full')).toHaveAttribute('src', reviewed(card.full));
      await expect(page.locator('#caption')).toHaveText(card.alt);
      await expect.poll(() => page.locator('#full').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([864, 1152]);
      const fullRatio = await page.locator('#full').evaluate(img => {
        const box = img.getBoundingClientRect();
        return box.width / box.height;
      });
      expect(fullRatio).toBeCloseTo(0.75, 2);
    }
    await page.locator('#next').click();
    await expect(page.locator('#full')).toHaveAttribute('src', '../review/tachie/2-human.webp');
    await page.locator('#close').click();

    await form.click();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(visibleCards.first().locator('img')).toHaveAttribute('src', '../review/previews/1-tachie-monster.webp');
    await expect(visibleCards.nth(1).locator('img')).toHaveAttribute('src', reviewed('review/previews/1-tachie-monster-ninety.webp'));
    await expect(visibleCards.nth(1).locator('.file')).toHaveText('review/tachie/1-monster-ninety.webp');
    await expect(visibleCards.nth(1).locator('figcaption > span').first()).toHaveText('立绘 · 临别赠物 · 魔物形态');
    await expect(visibleCards.nth(2).locator('img')).toHaveAttribute('src', reviewed('review/previews/1-tachie-monster-perfect.webp'));
    await expect(visibleCards.nth(2).locator('.file')).toHaveText('review/tachie/1-monster-perfect.webp');
    await expect(visibleCards.nth(2).locator('figcaption > span').first()).toHaveText('立绘 · 隐藏亲密 · 魔物形态');
    await expect(visibleCards.nth(12).locator('img')).toHaveAttribute('src', '../review/previews/5-tachie-monster.webp');
    await expect(visibleCards.nth(13).locator('img')).toHaveAttribute('src', reviewed('review/previews/5-tachie-monster-ninety.webp'));
    await expect(visibleCards.nth(13).locator('.file')).toHaveText('review/tachie/5-monster-ninety.webp');
    await expect(visibleCards.nth(14).locator('.file')).toHaveText('review/tachie/5-monster-perfect.webp');
    await expect(visibleCards.nth(16).locator('img')).toHaveAttribute('src', reviewed('review/previews/6-tachie-monster-ninety.webp'));
    await expect(visibleCards.nth(16).locator('.file')).toHaveText('review/tachie/6-monster-ninety.webp');
    await expect(visibleCards.nth(17).locator('.file')).toHaveText('review/tachie/6-monster-perfect.webp');
    await expect(visibleCards.nth(46).locator('img')).toHaveAttribute('src', reviewed('review/previews/16-tachie-monster-ninety.webp'));
    await expect(visibleCards.nth(46).locator('.file')).toHaveText('review/tachie/16-monster-ninety.webp');
    await expect(visibleCards.nth(47).locator('.file')).toHaveText('review/tachie/16-monster-perfect.webp');
    await visibleCards.nth(1).locator(':scope > button').click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/tachie/1-monster-ninety.webp'));
    await expect(page.locator('#caption')).toHaveText(/立绘 · 临别赠物 · 魔物形态$/);
    await page.locator('#close').click();
    await page.locator('#level-filter').selectOption('3');
    await expect(visibleCards).toHaveCount(3);
    await expect(visibleCards.nth(0).locator('img')).toHaveAttribute('src', reviewed('review/previews/3-tachie-monster.webp'));
    await expect(visibleCards.nth(1).locator('img')).toHaveAttribute('src', reviewed('review/previews/3-tachie-monster-ninety.webp'));
    await expect(visibleCards.nth(2).locator('img')).toHaveAttribute('src', reviewed('review/previews/3-tachie-monster-perfect.webp'));
    await expect.poll(() => page.evaluate(() => ({
      types: localStorage.getItem('linkblock.review.image-types'),
      level: localStorage.getItem('linkblock.review.level'),
      form: localStorage.getItem('linkblock.review.monster-form'),
    }))).toEqual({ types: 'tachie', level: '3', form: 'true' });
    await page.reload();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#level-filter')).toHaveValue('3');
    await expect(types.locator('input[value="tachie"]')).toBeChecked();
    await expect(types.locator('input[value="clear"]')).not.toBeChecked();
    await expect(visibleCards).toHaveCount(3);
    await expect(visibleCards.nth(0).locator('img')).toHaveAttribute('src', reviewed('review/previews/3-tachie-monster.webp'));
    await expect(visibleCards.nth(0).locator('.file')).toHaveText('review/tachie/3-monster.webp');
    await expect(visibleCards.nth(1).locator('.file')).toHaveText('review/tachie/3-monster-ninety.webp');
    await expect(visibleCards.nth(2).locator('.file')).toHaveText('review/tachie/3-monster-perfect.webp');

    await preset.getByRole('button', { name: '关卡图' }).click();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(types.locator('input[value="tachie"]')).not.toBeChecked();
    await expect(types.locator('input[value="clear"]')).toBeChecked();
    await expect(types.locator('input[value="full"]')).toBeChecked();
    await expect(types.locator('input[value="boss"]')).toBeChecked();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(visibleCards).toHaveCount(3);
    await expect(page.locator('#levels figure[data-image-type="tachie"]:visible')).toHaveCount(0);
    expect(await visibleCards.evaluateAll(figures => figures.map(figure => figure.getAttribute('data-image-type')))).toEqual(['clear', 'full', 'boss']);
    await types.locator('summary').click();
    await types.getByLabel('临别赠物图').uncheck();
    await types.getByLabel('立绘').check();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'false');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.locator('#level-filter')).toHaveValue('3');
    await expect(types.locator('input[value="full"]')).not.toBeChecked();
    await expect(types.locator('input[value="tachie"]')).toBeChecked();
    await expect(types.locator('input[value="clear"]')).toBeChecked();
    await expect(types.locator('input[value="boss"]')).toBeChecked();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await types.locator('summary').click();
    await types.getByLabel('临别赠物图').check();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 4 项');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390]) {
  test(`avg cutouts and backgrounds filter, toggle, and zoom at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const types = page.locator('#image-type-filter');
    const preset = page.locator('#type-preset');
    const visible = page.locator('#levels figure:visible');
    await expect(page.locator('header')).toContainText('透明扣图（立绘、立绘·临别赠物、立绘·隐藏亲密）');
    await expect(page.locator('header')).toContainText('背景·满血+完成、背景·击败 Boss');
    await expect(page.locator('#levels figure[data-image-type="cutout"]')).toHaveCount(LEVELS.length * 3);
    await expect(page.locator('#levels figure[data-image-type="bg-clear"]')).toHaveCount(LEVELS.length);
    await expect(page.locator('#levels figure[data-image-type="bg-boss"]')).toHaveCount(LEVELS.length);
    await expect(page.locator('#levels figure[data-image-type="cutout"] .mask-button')).toHaveCount(0);
    await expect(types.getByLabel('扣图')).not.toBeChecked();
    await expect(types.getByLabel('背景·满血+完成')).not.toBeChecked();
    await expect(types.getByLabel('背景·击败 Boss')).not.toBeChecked();
    for (const id of [1, 9, 15, 16, 20]) {
      const cutouts = page.locator(`#levels section[data-level="${id}"] figure[data-image-type="cutout"]`);
      await expect(cutouts).toHaveCount(3);
      await expect(cutouts.nth(0).locator('.file')).toHaveText(`review/cutouts/${id}-human.webp`);
      await expect(cutouts.nth(0).locator('figcaption > span').first()).toHaveText('立绘 · 人形');
      await expect(cutouts.nth(0).locator('img')).toHaveAttribute('src', reviewed(`review/previews/${id}-cutout-human.webp`));
      await expect(cutouts.nth(1).locator('.file')).toHaveText(`review/cutouts/${id}-human-ninety.webp`);
      await expect(cutouts.nth(1).locator('figcaption > span').first()).toHaveText('立绘·临别赠物 · 人形');
      await expect(cutouts.nth(2).locator('.file')).toHaveText(`review/cutouts/${id}-human-perfect.webp`);
      await expect(cutouts.nth(2).locator('figcaption > span').first()).toHaveText('立绘·隐藏亲密 · 人形');
      const clear = page.locator(`#levels section[data-level="${id}"] figure[data-image-type="bg-clear"]`);
      const boss = page.locator(`#levels section[data-level="${id}"] figure[data-image-type="bg-boss"]`);
      await expect(clear.locator('.file')).toHaveText(`review/backgrounds/${id}-bg-clear.webp`);
      await expect(clear.locator('figcaption > span').first()).toHaveText('背景·满血+完成');
      await expect(clear.locator('img')).toHaveAttribute('src', reviewed(`review/previews/${id}-bg-clear.webp`));
      await expect(boss.locator('.file')).toHaveText(`review/backgrounds/${id}-bg-boss.webp`);
      await expect(boss.locator('figcaption > span').first()).toHaveText('背景·击败 Boss');
    }

    await preset.getByRole('button', { name: '扣图', exact: true }).click();
    await expect(preset.getByRole('button', { name: '扣图', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'false');
    await expect(types.locator('summary')).toHaveText('图片类型：已选 1 项');
    await expect(visible).toHaveCount(LEVELS.length * 3);
    await expect(visible.first()).toHaveAttribute('data-image-type', 'cutout');
    const board = await visible.first().locator('button').evaluate(el => getComputedStyle(el).backgroundImage);
    expect(board).toContain('linear-gradient');
    const preview = visible.first().locator('img');
    await expect(preview).toHaveAttribute('src', reviewed('review/previews/1-cutout-human.webp'));
    await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 432 && image.naturalHeight === 576)).toBe(true);
    const ratio = await preview.evaluate(image => {
      const box = image.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(ratio).toBeCloseTo(0.75, 2);
    await visible.first().locator(':scope > button').click();
    await expect(page.locator('#position')).toHaveText(`1 / ${LEVELS.length * 3}`);
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/cutouts/1-human.webp'));
    await expect(page.locator('#full')).toHaveClass(/checker/);
    expect(await page.locator('#full').evaluate(el => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
    await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([864, 1152]);
    await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed('review/cutouts/1-human.webp'), page.url()).href);
    await expect(page.locator('#download')).toHaveAttribute('download', 'level-1-1-human.webp');
    await page.locator('#next').click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/cutouts/1-human-ninety.webp'));
    await expect(page.locator('#caption')).toHaveText(/立绘·临别赠物 · 人形$/);
    await page.locator('#viewer-form-toggle').click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/cutouts/1-monster-ninety.webp'));
    await expect(page.locator('#caption')).toHaveText(/立绘·临别赠物 · 魔物形态$/);
    await expect(page.locator('#full')).toHaveClass(/checker/);
    await page.locator('#close').click();
    await expect(visible.nth(1).locator('.file')).toHaveText('review/cutouts/1-monster-ninety.webp');
    await expect(visible.nth(1).locator('img')).toHaveAttribute('src', reviewed('review/previews/1-cutout-monster-ninety.webp'));
    await page.locator('#level-filter').selectOption('16');
    await expect(visible).toHaveCount(3);
    await expect(visible.nth(0).locator('.file')).toHaveText('review/cutouts/16-monster.webp');
    await expect(visible.nth(2).locator('.file')).toHaveText('review/cutouts/16-monster-perfect.webp');
    await visible.nth(2).locator(':scope > button').click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/cutouts/16-monster-perfect.webp'));
    await page.locator('#close').click();

    await preset.getByRole('button', { name: '背景', exact: true }).click();
    await expect(visible).toHaveCount(2);
    await expect(page.locator('#form-status')).toContainText('魔物形态');
    await expect(visible.nth(0)).toHaveAttribute('data-image-type', 'bg-clear');
    await expect(visible.nth(0).locator('.file')).toHaveText('review/backgrounds/16-bg-clear.webp');
    await expect(visible.nth(0).locator('figcaption > span').first()).toHaveText('背景·满血+完成');
    await expect(visible.nth(1).locator('.file')).toHaveText('review/backgrounds/16-bg-boss.webp');
    expect(await visible.nth(0).locator('button').evaluate(el => getComputedStyle(el).backgroundImage)).toBe('none');
    const bg = visible.nth(0).locator('img');
    await expect(bg).toHaveAttribute('src', reviewed('review/previews/16-bg-clear.webp'));
    await expect.poll(() => bg.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 1024 && image.naturalHeight === 576)).toBe(true);
    expect(await bg.evaluate(image => {
      const box = image.getBoundingClientRect();
      return box.width / box.height;
    })).toBeCloseTo(16 / 9, 2);
    await page.locator('#form-toggle').click();
    await expect(page.locator('#form-status')).toContainText('人形');
    await expect(visible.nth(0).locator('.file')).toHaveText('review/backgrounds/16-bg-clear.webp');
    await expect(visible.nth(0).locator('figcaption > span').first()).toHaveText('背景·满血+完成');
    await expect(visible.nth(1).locator('figcaption > span').first()).toHaveText('背景·击败 Boss');
    await visible.nth(0).locator(':scope > button').click();
    await expect(page.locator('#full')).not.toHaveClass(/checker/);
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/backgrounds/16-bg-clear.webp'));
    expect(await page.locator('#full').evaluate(el => getComputedStyle(el).backgroundImage)).toBe('none');
    await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([2048, 1152]);
    await page.locator('#next').click();
    await expect(page.locator('#position')).toHaveText('2 / 2');
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed('review/backgrounds/16-bg-boss.webp'));
    await expect(page.locator('#download')).toHaveAttribute('download', 'level-16-16-bg-boss.webp');
    await page.locator('#close').click();

    await page.locator('#level-filter').selectOption('all');
    await expect(visible).toHaveCount(LEVELS.length * 2);
    await types.locator('summary').click();
    await types.getByLabel('背景·击败 Boss').uncheck();
    await expect(visible).toHaveCount(LEVELS.length);
    await expect(visible.first()).toHaveAttribute('data-image-type', 'bg-clear');
    await types.getByLabel('扣图').check();
    await types.getByLabel('完成图', { exact: true }).check();
    await expect(page.locator('#levels figure[data-image-type="clear"]:visible')).toHaveCount(LEVELS.length);
    await expect(page.locator('#levels figure[data-image-type="cutout"]:visible')).toHaveCount(LEVELS.length * 3);
    await expect(page.locator('#levels figure[data-image-type="tachie"]:visible')).toHaveCount(0);
    await expect(page.locator('#levels figure[data-image-type="bg-boss"]:visible')).toHaveCount(0);
    await types.getByLabel('背景·满血+完成').uncheck();
    await types.getByLabel('扣图').uncheck();
    await types.getByLabel('完成图', { exact: true }).uncheck();
    await expect(page.locator('#filter-empty')).toBeVisible();
    await preset.getByRole('button', { name: '关卡图' }).click();
    await expect(visible).toHaveCount(LEVELS.length * 3);
    await expect(page.locator('#levels figure[data-image-type="clear"] .file').first()).toHaveText(LEVELS[0].restored);
    await expect(page.locator('#levels figure[data-image-type="tachie"]:visible')).toHaveCount(0);
    await expect(page.locator('#levels figure[data-image-type="cutout"]:visible')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('review layout fills wide screens and grows tachie with the plate column', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('linkblock.review.image-types'));
  const columnCount = () => page.locator('#levels .grid').first().evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  const placement = () => page.evaluate(() => {
    const main = document.querySelector('main')!.getBoundingClientRect();
    const [first, second] = [...document.querySelectorAll('#levels section')].slice(0, 2).map(section => section.getBoundingClientRect());
    const plate = document.querySelector('#levels figure[data-image-type="clear"], #levels figure')!.getBoundingClientRect();
    return {
      main: main.width,
      maxWidth: getComputedStyle(document.querySelector('main')!).maxWidth,
      contentRight: main.right - 28,
      sideBySide: Math.abs(first.top - second.top) < 2 && second.left > first.right - 1,
      filledTo: Math.max(first.right, second.right),
      plate: plate.width,
      scroll: document.documentElement.scrollWidth,
    };
  });
  for (const [width, rewardColumns, enemyColumns, sideBySide] of [[1280, 3, 6, false], [1920, 3, 6, false], [2560, 3, 6, true], [3840, 3, 6, true]] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/review/rewards.html');
    await expect.poll(columnCount).toBe(rewardColumns);
    const layout = await placement();
    expect(layout.maxWidth).toBe('3840px');
    expect(layout.main).toBeCloseTo(width, 0);
    expect(layout.sideBySide).toBe(sideBySide);
    expect(layout.filledTo).toBeGreaterThan(width - 40);
    expect(layout.scroll).toBeLessThanOrEqual(width);
    const plateRatio = await page.locator('#levels figure[data-image-type="clear"] img').first().evaluate(img => {
      const box = img.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(plateRatio).toBeCloseTo(1.5, 2);
    const nextHeading = sideBySide ? '3' : '2';
    const beforeHeading = await page.locator(`#levels section[data-level="${nextHeading}"] h2`).evaluate(el => el.getBoundingClientRect().top);
    await page.locator('#type-preset').getByRole('button', { name: '立绘', exact: true }).click();
    const tachie = await page.locator('#levels figure[data-image-type="tachie"]:visible').first().evaluate(figure => {
      const img = figure.querySelector('img')!.getBoundingClientRect();
      return { card: figure.getBoundingClientRect().width, width: img.width, height: img.height };
    });
    expect(tachie.width / tachie.height).toBeCloseTo(0.75, 2);
    expect(tachie.card).toBeCloseTo(layout.plate, 0);
    expect(tachie.height).toBeGreaterThan(tachie.width);
    const afterHeading = await page.locator(`#levels section[data-level="${nextHeading}"] h2`).evaluate(el => el.getBoundingClientRect().top);
    expect(afterHeading).toBeGreaterThan(beforeHeading + 100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.goto('/review/enemies.html');
    await expect.poll(columnCount).toBe(enemyColumns);
    const enemies = await placement();
    expect(enemies.sideBySide).toBe(sideBySide);
    expect(enemies.filledTo).toBeGreaterThan(width - 40);
    expect(enemies.scroll).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 3840, height: 1000 });
  await page.goto('/review/rewards.html');
  await page.locator('#image-type-filter summary').click();
  await page.locator('#image-type-filter').getByLabel('立绘').check();
  const mixed = await page.locator('#levels section').first().evaluate(section => {
    const plate = section.querySelector('figure[data-image-type="clear"] img')!.getBoundingClientRect();
    const portraits = [...section.querySelectorAll('figure[data-image-type="tachie"] img')].map(img => img.getBoundingClientRect());
    return {
      plate: { width: plate.width, height: plate.height },
      portraits: portraits.map(box => ({ width: box.width, height: box.height, ratio: box.width / box.height })),
    };
  });
  expect(mixed.portraits).toHaveLength(3);
  for (const portrait of mixed.portraits) {
    expect(portrait.width).toBeCloseTo(mixed.plate.width, 0);
    expect(portrait.ratio).toBeCloseTo(0.75, 2);
    expect(portrait.height).toBeGreaterThan(mixed.plate.height * 1.8);
  }
});

/** L12 and L20 monster standing portraits. Must match artworkRevision(). */
const TACHIE_L12_L20 = new Set([
  '12-monster', '12-monster-ninety', '12-monster-perfect',
  '20-monster', '20-monster-ninety', '20-monster-perfect',
]);

/** Standing portraits replaced in fix round 2. Must match artworkRevision(). */
const FIX_R2_TACHIE = new Set([
  '2-monster-perfect',
  '11-monster-perfect',
  '14-monster-perfect',
  '19-monster-perfect',
]);

/** Standing portraits replaced in fix round 1. Must match artworkRevision(). */
const FIX_R1_TACHIE = new Set([
  '1-monster-ninety', '1-monster-perfect',
  '2-monster-ninety',
  '3-human', '3-monster', '3-monster-perfect',
  '5-monster-perfect',
  '7-monster-ninety', '7-monster-perfect',
  '9-monster-ninety',
  '11-monster-ninety',
  '13-monster', '13-monster-ninety',
  '15-monster-ninety', '15-monster-perfect',
  '16-human', '16-monster',
  '17-monster', '17-monster-ninety', '17-monster-perfect',
  '19-monster', '19-monster-ninety',
]);

/** Human plates replaced in place for r9. Level 12 kept the previous file. */
function reviewed(file: string) {
  const path = file.replace(/^\.\.\//, '');
  if (/^review\/(?:cutouts\/(?:17-monster(?:-ninety|-perfect)?|19-monster(?:-perfect)?)|previews\/(?:17-cutout-monster(?:-ninety|-perfect)?|19-cutout-monster(?:-perfect)?))\.webp$/.test(path)) return `../${path}?v=avg-cutout-r3`;
  if (/^review\/cutouts\/\d+-.+\.webp$/.test(path) || /^review\/previews\/\d+-cutout-.+\.webp$/.test(path)) {
    return `../${path}?v=avg-cutout-r2`;
  }
  if (/^review\/(?:backgrounds|previews)\/\d+-bg-(?:clear|boss)\.webp$/.test(path)) {
    return `../${path}?v=avg-bg-180`;
  }
  const master = /^review\/tachie\/(.+)\.webp$/.exec(path);
  const preview = /^review\/previews\/(\d+)-tachie-(.+)\.webp$/.exec(path);
  const fixStem = master?.[1] ?? (preview ? `${preview[1]}-${preview[2]}` : undefined);
  if (fixStem && TACHIE_L12_L20.has(fixStem)) return `../${path}?v=tachie-l12-l20`;
  if (fixStem && FIX_R2_TACHIE.has(fixStem)) return `../${path}?v=fix-r2`;
  if (fixStem && FIX_R1_TACHIE.has(fixStem)) return `../${path}?v=fix-r1`;
  const bust = /^levels\/(?:11|13|14|15|16|17|18|19|20)\/v2\//.test(path)
    || /^review\/previews\/(?:11|13|14|15|16|17|18|19|20)-[^-]+-human\.webp$/.test(path);
  const outfit = /^review\/tachie\/[1-5]-human-(?:ninety|perfect)\.webp$/.test(path)
    || /^review\/previews\/[1-5]-tachie-human-(?:ninety|perfect)\.webp$/.test(path);
  const outfitNext = /^review\/tachie\/(?:[6-9]|1[0-5])-human-(?:ninety|perfect)\.webp$/.test(path)
    || /^review\/previews\/(?:[6-9]|1[0-5])-tachie-human-(?:ninety|perfect)\.webp$/.test(path);
  const outfitLast = /^review\/tachie\/(?:1[6-9]|20)-human-(?:ninety|perfect)\.webp$/.test(path)
    || /^review\/previews\/(?:1[6-9]|20)-tachie-human-(?:ninety|perfect)\.webp$/.test(path);
  const outfitMonster = /^review\/tachie\/[1-5]-monster-(?:ninety|perfect)\.webp$/.test(path)
    || /^review\/previews\/[1-5]-tachie-monster-(?:ninety|perfect)\.webp$/.test(path);
  const outfitMonsterNext = /^review\/tachie\/(?:[6-9]|1[0-9]|20)-monster-(?:ninety|perfect)\.webp$/.test(path)
    || /^review\/previews\/(?:[6-9]|1[0-9]|20)-tachie-monster-(?:ninety|perfect)\.webp$/.test(path);
  const formalCg = /^cg\/\d+\/[a-z0-9]+-monster(?:-diff)?\.webp$/.test(path)
    || /^review\/previews\/\d+-cg-[a-z0-9]+-monster(?:-diff)?\.webp$/.test(path);
  const revision = outfit ? '?v=outfit-1' : outfitNext ? '?v=outfit-2' : outfitLast ? '?v=outfit-3' : outfitMonster ? '?v=outfit-m1' : outfitMonsterNext ? '?v=outfit-m2' : /^(?:levels\/(?:1[1-9]|20)\/alpha-v1|monster\/(?:1[1-9]|20))\/(?:mask\.png|(?:portrait-)?sealed\.webp)$/.test(path) ? '?v=alpha-detail-2' : /^monster\/(?:1[1-9]|20)\//.test(path) || /^review\/previews\/(?:8|10|1[1-9]|20)-[^-]+-monster\.webp$/.test(path) ? '?v=phase2-final' : path === 'levels/13/perfect-v1/perfect.webp' || path === 'review/previews/13-perfect-human.webp'
    ? '?v=2' : /^review\/previews\/(?:1[1-9]|20)-(?:restored|ninety|perfect)-human\.webp$/.test(path) ? '?v=phase2-v26' : bust ? '?v=r9' : formalCg ? '?v=cg-4' : '';
  return `../${path}${revision}`;
}

for (const width of [1280, 390]) {
  test(`completion masks can be reviewed in both forms at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const buttons = page.locator('#levels .mask-button');
    const dialog = page.locator('#mask-viewer');
    test.setTimeout(180000);
    await expect(buttons).toHaveCount(LEVELS.length);
    for (const monster of [false, true]) {
      if (monster) await page.locator('#form-toggle').click();
      for (const id of LEVELS.map(level => level.id)) {
        await page.locator('#level-filter').selectOption(String(id));
        const card = page.locator('#levels section:visible figure').first();
        await card.locator('.mask-button').click();
        await expect(dialog).toBeVisible();
        await expect(page.locator('#mask-note')).toContainText('红色区域');
        const mask = monster ? `monster/${id}/mask.png` : LEVELS[id - 1].mask;
        const art = monster ? `monster/${id}/restored.webp` : LEVELS[id - 1].restored;
        await expect(page.locator('#mask-base')).toHaveAttribute('src', reviewed(art));
        await expect(page.locator('#mask-raw')).toHaveAttribute('src', reviewed(mask));
        await expect(page.locator('#mask-download')).toHaveAttribute('href', reviewed(mask));
        await expect(page.locator('#mask-caption')).toContainText(monster ? '魔物形态' : '人形');
        const overlay = await page.locator('#mask-overlay').evaluate((canvas: HTMLCanvasElement) => {
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          let colored = 0, clear = 0, partial = 0;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i]) colored++;
            else clear++;
            if (data[i] > 0 && data[i] < 110) partial++;
          }
          return { colored, clear, partial };
        });
        expect(overlay.colored).toBeGreaterThan(1000);
        expect(overlay.clear).toBeGreaterThan(1000);
        if (id >= 11) expect(overlay.partial).toBeGreaterThan(0);
        await page.locator('#mask-show-raw').click();
        await expect(page.locator('#mask-raw')).toBeVisible();
        await expect(page.locator('#mask-overlay')).toBeHidden();
        await page.locator('#mask-show-overlay').click();
        await expect(page.locator('#mask-overlay')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
        await expect(card.locator('.mask-button')).toBeFocused();
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const [pageName, perLevel] of [['rewards', 3], ['enemies', 6]] as const) {
  const count = LEVELS.length * perLevel;
  test(`${pageName} review loads every current image and opens the original`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/review/${pageName}.html`);
    const tachieCount = pageName === 'rewards' ? TACHIE_CARD_COUNT : 0;
    const cutoutCount = pageName === 'rewards' ? LEVELS.length * 3 : 0;
    const backgroundCount = pageName === 'rewards' ? LEVELS.length * 2 : 0;
    const formalCgCount = pageName === 'rewards' ? FORMAL_CG_IMAGE_COUNT : 0;
    const art = page.locator(pageName === 'rewards' ? '#levels figure[data-image-type="clear"], #levels figure[data-image-type="full"], #levels figure[data-image-type="boss"]' : '#levels figure');
    await expect(page.locator('#levels section')).toHaveCount(LEVELS.length);
    await expect(page.locator('#levels img')).toHaveCount(count + tachieCount + cutoutCount + backgroundCount + formalCgCount);
    if (pageName === 'rewards') {
      await expect(page.locator('#levels figure[data-image-type="cg"]')).toHaveCount(FORMAL_CG_CARD_COUNT);
      const cgFiles = await page.locator('#levels figure[data-image-type="cg"] .file').allTextContents();
      expect(cgFiles).toEqual(FORMAL_CG_BASE_FILES);
      expect(readFileSync(resolve('public/review/rewards.html'), 'utf8')).not.toMatch(/cg\/(?:[1-9]|1[1-3]|1[67])\/(?:meet|gift|hidden)-human/);
    }
    // Trigger lazy assets, including the final chapters below the viewport.
    const broken = await page.locator('#levels img').evaluateAll(async images => {
      await Promise.all(images.map(image => {
        const img = image as HTMLImageElement;
        img.loading = 'eager';
        return img.decode().catch(() => {});
      }));
      return images.filter(image => !(image as HTMLImageElement).naturalWidth).map(image => (image as HTMLImageElement).src);
    });
    expect(broken).toEqual([]);
    if (pageName === 'rewards') {
      const sizes = await art.locator('img').evaluateAll(images => images.map(image => {
        const img = image as HTMLImageElement, box = img.getBoundingClientRect();
        return { source: [img.naturalWidth, img.naturalHeight], ratio: box.width / box.height };
      }));
      for (const size of sizes) {
        expect(size.source).toEqual([768, 512]);
        expect(size.ratio).toBeCloseTo(1.5, 2);
      }
      await expect(art.locator('.dimensions')).toHaveText(Array(count).fill('1536 × 1024'));
    }
    await page.locator('#level-filter').selectOption('10');
    await expect(page.locator('#levels section:visible')).toHaveCount(1);
    const originals = page.locator('#levels section:visible .grid .file');
    const original = '../' + await originals.first().textContent();
    expect(original).toContain(pageName === 'rewards' ? LEVELS[9].restored : LEVELS[9].sprites.tree);
    await page.locator('#levels section:visible figure > button').first().click();
    await expect(page.locator('#viewer')).toBeVisible();
    await expect(page.locator('#download')).toHaveAttribute('href', new URL(original!, page.url()).href);
    const visibleImages = page.locator('#levels section:visible .grid figure:visible img');
    const sourceAt = async (index: number) => '../' + await originals.nth(index).textContent();
    const assertCurrent = async (index: number, total: number, source: string, label: string) => {
      await expect(page.locator('#position')).toHaveText(`${index + 1} / ${total}`);
      await expect(page.locator('#full')).toHaveAttribute('src', source);
      await expect(page.locator('#full')).toHaveAttribute('alt', label);
      await expect(page.locator('#caption')).toHaveText(label);
      await expect(page.locator('#download')).toHaveAttribute('href', new URL(source, page.url()).href);
      await expect(page.locator('#download')).toHaveAttribute('download', `level-10-${source.split('/').pop()}`);
    };
    // A filtered viewer loops within this level, and keeps captions/downloads in sync.
    await page.getByRole('button', { name: '上一张', exact: true }).click();
    await assertCurrent(perLevel - 1, perLevel, await sourceAt(perLevel - 1), (await visibleImages.last().getAttribute('alt'))!);
    await page.keyboard.press('ArrowRight');
    await assertCurrent(0, perLevel, original!, (await visibleImages.first().getAttribute('alt'))!);
    await page.getByRole('button', { name: '下一张', exact: true }).click();
    await assertCurrent(1, perLevel, await sourceAt(1), (await visibleImages.nth(1).getAttribute('alt'))!);
    await page.keyboard.press('Escape');
    await expect(page.locator('#viewer')).not.toBeVisible();
    await expect(page.locator('#levels section:visible figure > button').first()).toBeFocused();
    // With all levels visible, arrows cross chapter boundaries and wrap the catalog.
    await page.locator('#level-filter').selectOption('all');
    await page.locator('#levels figure > button').first().click();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#position')).toHaveText(`${count} / ${count}`);
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed(await page.locator('#levels .grid figure:visible .file').last().textContent() ?? ''));
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#position')).toHaveText(`1 / ${count}`);
    await page.locator('#close').click();
    await art.nth(perLevel - 1).locator(':scope > button').click();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#full')).toHaveAttribute('src', '../' + await art.nth(perLevel).locator('.file').textContent());
    await page.locator('#close').click();
    if (pageName === 'enemies') {
      await page.locator('#animation-toggle').click();
      await expect(page.locator('#animation-toggle')).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('[data-frame]')).toHaveCount(4);
      const frames = await page.locator('[data-frame]').evaluateAll(canvases => canvases.map(c => (c as HTMLCanvasElement).toDataURL()));
      expect(new Set(frames).size).toBe(4);
    }
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(errors).toEqual([]);
  });
}

test('rewards review 正式CG lists and renders the Chapter 1–9, 11–13, and 16–17 monster-form plates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/review/rewards.html');
  const types = page.locator('#image-type-filter');
  await types.locator('summary').click();
  await types.getByLabel('完成图').uncheck();
  await types.getByLabel('临别赠物图').uncheck();
  await types.getByLabel('隐藏亲密图').uncheck();
  await types.getByLabel('正式CG').check();
  await expect(page.locator('#levels figure[data-image-type="cg"]:visible')).toHaveCount(FORMAL_CG_CARD_COUNT);
  const cards = page.locator('#levels figure[data-image-type="cg"]:visible');
  await expect(cards.locator('.file')).toHaveText(FORMAL_CG_BASE_FILES);
  for (const chapter of FORMAL_CG_CHAPTERS) {
    await expect(page.locator(`#levels section[data-level="${chapter}"] figure[data-image-type="cg"]`)).toHaveCount(FORMAL_CG_SCENES_BY_CHAPTER[chapter].length);
  }
  const broken = await cards.locator('img').evaluateAll(async images => {
    await Promise.all(images.map(image => {
      const img = image as HTMLImageElement;
      img.loading = 'eager';
      return img.decode().catch(() => {});
    }));
    return images.filter(image => !(image as HTMLImageElement).naturalWidth).map(image => (image as HTMLImageElement).src);
  });
  expect(broken).toEqual([]);
  const first = cards.first();
  await expect(first).toHaveAttribute('data-cg-frame', 'full');
  await expect(first).toHaveAttribute('data-cg-plate', 'base');
  await expect.poll(() => first.locator('img.cg-base').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([768, 576]);
  const fullBox = await first.locator('.cg-stage').evaluate(stage => {
    const box = stage.getBoundingClientRect();
    return box.width / box.height;
  });
  expect(fullBox).toBeCloseTo(4 / 3, 2);
  await first.getByRole('button', { name: '16:9 缓动预览', exact: true }).click();
  await expect(first).toHaveAttribute('data-cg-frame', 'pan');
  const panBox = await first.locator('.cg-stage').evaluate(stage => {
    const box = stage.getBoundingClientRect();
    return box.width / box.height;
  });
  expect(panBox).toBeCloseTo(16 / 9, 2);
  await first.getByRole('button', { name: '差分', exact: true }).click();
  await expect(first).toHaveAttribute('data-cg-plate', 'diff');
  await expect(first.locator('.file')).toHaveText('cg/1/meet-monster-diff.webp');
  await expect.poll(() => first.locator('img.cg-diff').evaluate((image: HTMLImageElement) => getComputedStyle(image).opacity)).toBe('1');
  await first.locator(':scope > button').click();
  await expect(page.locator('#viewer')).toBeVisible();
  await expect(page.locator('#full')).toHaveAttribute('src', reviewed('cg/1/meet-monster.webp'));
  await expect(page.locator('#full-diff')).toHaveAttribute('src', reviewed('cg/1/meet-monster-diff.webp'));
  await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);
  await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1200);
  await page.locator('#viewer-cg-tools').getByRole('button', { name: '4:3 原画', exact: true }).click();
  await expect(page.locator('#viewer')).toHaveAttribute('data-cg-frame', 'full');
  await page.locator('#viewer-cg-tools').getByRole('button', { name: '底图', exact: true }).click();
  await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed('cg/1/meet-monster.webp'), page.url()).href);
  await page.locator('#close').click();
  for (const chapter of [2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 16, 17] as const) {
    await page.locator('#level-filter').selectOption(String(chapter));
    const chapterCards = page.locator(`#levels section[data-level="${chapter}"] figure[data-image-type="cg"]:visible`);
    await expect(chapterCards).toHaveCount(FORMAL_CG_SCENES.length);
    const chapterFirst = chapterCards.first();
    await expect(chapterFirst.locator('.file')).toHaveText(`cg/${chapter}/meet-monster.webp`);
    await expect(chapterFirst).toHaveAttribute('data-cg-frame', 'full');
    const chapterBox = await chapterFirst.locator('.cg-stage').evaluate(stage => {
      const box = stage.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(chapterBox).toBeCloseTo(4 / 3, 2);
    await chapterFirst.getByRole('button', { name: '16:9 缓动预览', exact: true }).click();
    await expect(chapterFirst).toHaveAttribute('data-cg-frame', 'pan');
    await chapterFirst.getByRole('button', { name: '差分', exact: true }).click();
    await expect(chapterFirst.locator('.file')).toHaveText(`cg/${chapter}/meet-monster-diff.webp`);
    await chapterFirst.locator(':scope > button').click();
    await expect(page.locator('#viewer')).toBeVisible();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed(`cg/${chapter}/meet-monster.webp`));
    await expect(page.locator('#full-diff')).toHaveAttribute('src', reviewed(`cg/${chapter}/meet-monster-diff.webp`));
    await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);
    await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1200);
    await page.locator('#close').click();
  }
  await page.locator('#level-filter').selectOption('12');
  const chapterTwelveCards = page.locator('#levels section[data-level="12"] figure[data-image-type="cg"]:visible');
  await expect(chapterTwelveCards).toHaveCount(1);
  const chapterTwelveHidden = chapterTwelveCards.first();
  await expect(chapterTwelveHidden.locator('.file')).toHaveText('cg/12/hidden-monster.webp');
  await expect(chapterTwelveHidden).toHaveAttribute('data-cg-frame', 'full');
  await chapterTwelveHidden.getByRole('button', { name: '16:9 缓动预览', exact: true }).click();
  await expect(chapterTwelveHidden).toHaveAttribute('data-cg-frame', 'pan');
  await chapterTwelveHidden.getByRole('button', { name: '差分', exact: true }).click();
  await expect(chapterTwelveHidden.locator('.file')).toHaveText('cg/12/hidden-monster-diff.webp');
  await chapterTwelveHidden.locator(':scope > button').click();
  await expect(page.locator('#viewer')).toBeVisible();
  await expect(page.locator('#full')).toHaveAttribute('src', reviewed('cg/12/hidden-monster.webp'));
  await expect(page.locator('#full-diff')).toHaveAttribute('src', reviewed('cg/12/hidden-monster-diff.webp'));
  await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);
  await expect.poll(() => page.locator('#full').evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1200);
  await page.locator('#close').click();
  expect(errors).toEqual([]);
});

for (const width of [1280, 390]) {
  test(`review switches all rewards and downloads without losing place at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const images = page.locator('#levels figure[data-image-type="clear"] img, #levels figure[data-image-type="full"] img, #levels figure[data-image-type="boss"] img');
    const toggle = page.locator('#form-toggle');
    const previewPaths = (form: string) => LEVELS.flatMap(l => ['restored', 'ninety', 'perfect'].map(kind => `review/previews/${l.id}-${kind}-${form}.webp`));
    const humanPaths = previewPaths('human'), monsterPaths = previewPaths('monster');
    const assertImages = async (paths: string[]) => {
      await expect(images).toHaveCount(LEVELS.length * 3);
      await images.evaluateAll(imgs => imgs.forEach(image => {
        const img = image as HTMLImageElement;
        img.loading = 'eager';
      }));
      await expect.poll(() => images.evaluateAll((imgs, expected) => imgs.every((image, index) => {
        const img = image as HTMLImageElement;
        const url = expected[index] as string;
        return img.getAttribute('src') === url &&
          img.currentSrc === new URL(url, document.baseURI).href &&
          img.complete && img.naturalWidth === 768 && img.naturalHeight === 512;
      }), paths.map(reviewed)), { timeout: 30000, message: 'All selected reward previews should load at their preview size' }).toBe(true);
    };
    await assertImages(humanPaths);
    const dock = page.locator('#form-dock');
    const dockToggle = page.locator('#dock-toggle');
    const initial = (await dock.boundingBox())!;
    expect(initial.y).toBeGreaterThan(844 / 2);
    expect(initial.x + initial.width).toBeCloseTo(width, 0);
    await dockToggle.click();
    await expect(dockToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeHidden();
    const collapsed = (await dock.boundingBox())!;
    expect(collapsed.width).toBeLessThan(initial.width);
    expect(collapsed.x + collapsed.width).toBeCloseTo(width, 0);
    await dockToggle.click();
    await expect(dockToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto';window.scrollTo(0, 1500); });
    const scroll = await page.evaluate(() => scrollY);
    const scrolled = (await dock.boundingBox())!;
    expect(scrolled.x).toBe(initial.x);
    expect(scrolled.y).toBe(initial.y);
    expect(scrolled.x + scrolled.width).toBeCloseTo(width, 0);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#form-status')).toContainText('魔物形态');
    await assertImages(monsterPaths);
    expect(await page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
    await page.locator('#level-filter').selectOption('4');
    await expect(page.locator('#levels section:visible')).toHaveCount(1);
    await page.locator('#levels section:visible figure > button').nth(1).click();
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/4/ninety.webp');
    await expect(page.locator('#download')).toHaveAttribute('download', 'level-4-ninety.webp');
    await page.locator('#viewer-form-toggle').click();
    await expect(page.locator('#full')).toHaveAttribute('src', `../${LEVELS[3].rewardNinety}`);
    await expect(page.locator('#caption')).toContainText('人形');
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await assertImages(humanPaths);
    await page.locator('#viewer-form-toggle').click();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/4/perfect.webp');
    await expect(page.locator('#download')).toHaveAttribute('href', new URL('../monster/4/perfect.webp', page.url()).href);
    await page.keyboard.press('Escape');
    await expect(page.locator('#level-filter')).toHaveValue('4');
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await assertImages(monsterPaths);
    await toggle.click();
    await assertImages(humanPaths);
    await page.locator('#level-filter').selectOption('13');
    await page.locator('#levels section:visible figure > button').nth(2).click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed(LEVELS[12].rewardPerfect));
    await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed(LEVELS[12].rewardPerfect), page.url()).href);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('nearby previews preload and wait for decoding without stale switches', async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  let requested = false;
  const originalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/monster/') || request.url().includes('/levels/1/v10/restored.webp')) originalRequests.push(request.url());
  });
  await page.route('**/review/previews/1-restored-monster.webp', async route => {
    requested = true;
    await blocked;
    await route.continue();
  });
  try {
    await page.goto('/review/rewards.html', { waitUntil: 'domcontentloaded' });
    const card = page.locator('#levels figure').first(), img = card.locator('img');
    await card.scrollIntoViewIfNeeded();
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await expect.poll(() => requested).toBe(true);
    expect(originalRequests).toEqual([]);
    const toggle = page.locator('#form-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await expect(card.locator('figcaption')).toContainText('人形');
    await toggle.click();
    release();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await toggle.click();
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-monster.webp');
    await expect(card.locator('figcaption')).toContainText('魔物形态');
    await card.locator(':scope > button').click();
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/1/restored.webp');
    await expect(page.locator('#download')).toHaveAttribute('href', new URL('../monster/1/restored.webp', page.url()).href);
  } finally { release(); }
});

test('loads visible previews first, then retains all forms for later comparisons', async ({ page }) => {
  // Intercepting a request disables the browser HTTP cache. Count the page's
  // preloader objects instead of network events, which can include revalidation
  // or refetches when Chromium evicts an image under memory pressure.
  await page.addInitScript(() => {
    const original = window.Image;
    (window as any).__previewImagesCreated = 0;
    window.Image = new Proxy(original, {
      construct(target, args, newTarget) {
        (window as any).__previewImagesCreated++;
        return Reflect.construct(target, args, newTarget);
      },
    });
  });
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  let visibleRequested = false;
  const requested: string[] = [], completed = new Set<string>();
  page.on('request', request => {
    if (request.url().includes('/review/previews/')) requested.push(new URL(request.url()).pathname);
  });
  page.on('requestfinished', request => {
    if (request.url().includes('/review/previews/')) completed.add(new URL(request.url()).pathname);
  });
  await page.route('**/review/previews/1-restored-monster.webp', async route => {
    visibleRequested = true;
    await blocked;
    await route.continue();
  });
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/review/rewards.html', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => visibleRequested).toBe(true);
    expect(requested.some(path => path.endsWith('/10-perfect-monster.webp'))).toBe(false);
    release();
    const previewCount = LEVELS.length * 6 + TACHIE_LEVELS.length * 2 + TACHIE_OUTFIT_LEVELS.length * 2 + TACHIE_MONSTER_OUTFIT_LEVELS.length * 2 + LEVELS.length * 3 * 2 + LEVELS.length * 2;
    await expect.poll(() => completed.size, { timeout: 30000 }).toBe(previewCount);
    const before = await page.evaluate(() => (window as any).__previewImagesCreated);
    expect(before).toBe(previewCount);
    expect([...completed].some(path => /\/(?:[1-9]|1[1-3]|1[67])-cg-/.test(path))).toBe(false);
    await page.locator('#levels section').last().scrollIntoViewIfNeeded();
    await page.locator('#form-toggle').click();
    const last = page.locator('#levels section').last().locator('figure:visible img').last();
    await expect(last)
      .toHaveAttribute('src', reviewed(`review/previews/${LEVELS.length}-perfect-monster.webp`));
    await page.locator('#form-toggle').click();
    await page.locator('#form-toggle').click();
    await expect(last)
      .toHaveAttribute('src', reviewed(`review/previews/${LEVELS.length}-perfect-monster.webp`));
    await expect.poll(() => last.evaluate((img: HTMLImageElement) =>
      img.complete && img.naturalWidth === 768 && img.naturalHeight === 512)).toBe(true);
    expect(await page.evaluate(() => (window as any).__previewImagesCreated)).toBe(before);
  } finally { release(); }
});

test.describe('touch review navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('horizontal swipes change images while vertical gestures do not', async ({ page }) => {
    await page.goto('/review/rewards.html');
    await page.locator('#level-filter').selectOption('7');
    await page.locator('#levels section:visible figure > button').first().click();
    await page.locator('#full').evaluate((img: HTMLImageElement) => img.decode());
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      const box = (await page.locator('#full').boundingBox())!;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 5; step++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * step / 5, y: y + dy * step / 5 }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(-100, 0);
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await expect(page.locator('#full')).toHaveAttribute('src', `../${LEVELS[6].rewardNinety}`);
    await swipe(100, 0);
    await expect(page.locator('#position')).toHaveText('1 / 3');
    await swipe(0, -65);
    await expect(page.locator('#position')).toHaveText('1 / 3');
    await page.getByRole('button', { name: '上一张', exact: true }).click();
    await expect(page.locator('#position')).toHaveText('3 / 3');
    expect(await page.locator('#viewer').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await cdp.detach();
  });
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`gallery cards and enlarged rewards keep the same canvas at ${viewport.width}px`, async ({ page }) => {
    const reviewRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/monster/')) reviewRequests.push(request.url()); });
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      const ids = Array.from({ length: 20 }, (_, i) => i + 1);
      const earned = { clear: true, ninety: true, perfect: true };
      localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 20, cleared: ids }));
      localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ ...earned,
        levels: Object.fromEntries(ids.slice(1).map(id => [id, earned])) }));
    });
    await page.goto('/');
    await page.locator('#menu-gallery').click();
    const images = page.locator('.gallery-item > img');
    await expect(images).toHaveCount(60);
    const sizes = [];
    for (const handle of await images.elementHandles()) {
      sizes.push(await handle.evaluate(async image => {
        const img = image as HTMLImageElement; img.loading = 'eager'; await img.decode();
        const box = img.getBoundingClientRect();
        return { src: img.getAttribute('src'), natural: [img.naturalWidth, img.naturalHeight], ratio: box.width / box.height };
      }));
    }
    const paths = LEVELS.flatMap(level => [level.restored, level.rewardNinety, level.rewardPerfect]);
    for (let i = 0; i < sizes.length; i++) {
      expect(sizes[i].src).toContain(paths[i]);
      expect(sizes[i].natural).toEqual([1536, 1024]);
      expect(sizes[i].ratio).toBeCloseTo(1.5, 2);
    }
    for (const index of [0, 1, 2, 26, 29]) {
      await page.locator('.gallery-item').nth(index).click();
      await expect(page.locator('#viewer')).toBeVisible();
      const bounds = await page.locator('#viewer-img').evaluate(async (img: HTMLImageElement) => {
        await img.decode(); const box = img.getBoundingClientRect();
        return { width: box.width, height: box.height };
      });
      expect(bounds.width / bounds.height).toBeCloseTo(1.5, 2);
      expect(bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(bounds.height).toBeLessThanOrEqual(viewport.height - 96);
      await page.locator('#viewer-close').click();
    }
    expect(reviewRequests).toEqual([]);
  });
}

test('player uses four frames, freezes on pause, and respects reduced motion', async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nwindow.battle = () => game;` });
  });
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    const samples: number[] = [];
    Object.assign(window, { spiritSamples: samples });
    CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof draw>) {
      if (args[0] instanceof HTMLImageElement && args[0].src.endsWith('/sprites/player-spirit.webp')) {
        samples.push(args[1]);
      }
      return Reflect.apply(draw, this, args);
    };
  });
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.evaluate(() => {
    const game = window.battle();
    game.enemies = []; game.boss = undefined; game.hazards = []; game.protection = 0;
  });
  const samples = () => page.evaluate(() => [...new Set((window as unknown as { spiritSamples: number[] }).spiritSamples)]);
  const reset = () => page.evaluate(() => { (window as unknown as { spiritSamples: number[] }).spiritSamples.length = 0; });
  await page.clock.runFor(850);
  expect((await samples()).length).toBe(4);
  await page.keyboard.press('KeyP');
  await expect(page.locator('#overlay')).toBeVisible();
  expect(await page.locator('.overlay-card').evaluate(e => getComputedStyle(e).borderImageSource)).toContain('torn-parchment.webp');
  expect(await page.locator('.overlay-card').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await reset(); await page.clock.runFor(850);
  expect((await samples()).length).toBe(1);
  await page.locator('#primary').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(40); await reset(); await page.clock.runFor(850);
  expect(await samples()).toEqual([0]);
});

test('BGM tab lists menu, combat, and the four AVG stems', async ({ page }) => {
  const manifest = JSON.parse(readFileSync(resolve('public/audio/avg-suno-v1-sources.json'), 'utf8')) as {
    title: string;
    outputs: { file: string }[];
  }[];
  const liveStem = (row: { outputs: { file: string }[] }) => row.outputs.find(output => output.file.endsWith('.ogg') && !output.file.includes('/variants/'))!.file.split('/').pop()!.replace(/\.ogg$/, '');
  const required = ['avg-night-water-suno-v1', 'avg-unseal-soft-suno-v1', 'avg-afterglow-near-suno-v1', 'avg-trueform-gaze-suno-v1'];
  const kinds = ['meet', 'meetClear', 'giftClear', 'hiddenClear'] as const;
  const kindLabel = { meet: '初见', meetClear: '解封', giftClear: '赠物', hiddenClear: '亲密' };

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/rewards.html');
  await expect(page.locator('nav a[aria-current="page"]')).toHaveText('奖励图片');
  const levelOne = page.locator('#levels section[data-level="1"] .bgm-row');
  for (const label of ['背景音乐', '初见', '解封', '临别', '赠物', '再访', '亲密']) {
    await expect(levelOne.getByRole('button', { name: new RegExp(label) })).toBeVisible();
  }
  await page.locator('nav a[href="music.html"]').click();
  await expect(page).toHaveURL(/\/review\/music\.html$/);
  await expect(page.locator('nav a[aria-current="page"]')).toHaveText('背景音乐');
  await expect(page.getByRole('heading', { name: /菜单曲/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /过场曲 \/ AVG/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /战斗曲/ })).toBeVisible();

  const avg = page.locator('#bgm-avg');
  const stems = await avg.locator('.bgm-entry').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-stem')));
  expect(stems).toEqual(manifest.map(liveStem));
  for (const stem of required) expect(stems).toContain(stem);
  for (const row of manifest) {
    const stem = liveStem(row);
    const card = avg.locator(`.bgm-entry[data-stem="${stem}"]`);
    await expect(card.locator('h3')).toHaveText(row.title);
    await expect(card.locator('.file')).toHaveText(stem);
    for (const kind of kinds) {
      const ids = LEVELS.filter(level => sceneMusicStem(level.id, kind, level.music) === stem).map(level => String(level.id));
      const usage = card.locator(`[data-kind="${kind}"]`);
      if (!ids.length) {
        await expect(usage).toHaveCount(0);
      } else {
        await expect(usage).toHaveAttribute('data-levels', ids.join(','));
        await expect(usage).toContainText(kindLabel[kind]);
        if (ids.length === LEVELS.length) await expect(usage).toContainText(`全部 ${LEVELS.length} 关`);
      }
    }
  }
  const night = avg.locator('.bgm-entry[data-stem="avg-night-water-suno-v1"]');
  await expect(night).toContainText('卢坎');
  await expect(night).toContainText('紫绎');

  await expect(page.locator('#bgm-menu .bgm-entry')).toHaveCount(1);
  await expect(page.locator('#bgm-menu')).toContainText('谜趣之门');
  await expect(page.locator('#bgm-menu .file')).toHaveText('curious-pages-suno-v1');
  const combat = page.locator('#bgm-combat .bgm-entry');
  await expect(combat).toHaveCount(LEVELS.length);
  for (const [index, level] of LEVELS.entries()) {
    const card = combat.nth(index);
    await expect(card).toHaveAttribute('data-stem', level.music);
    await expect(card.locator('h3')).toHaveText(level.title);
    for (const kind of kinds) {
      const ids = LEVELS.filter(other => sceneMusicStem(other.id, kind, other.music) === level.music).map(other => String(other.id));
      const usage = card.locator(`[data-kind="${kind}"]`);
      if (!ids.length) await expect(usage).toHaveCount(0);
      else {
        await expect(usage).toHaveAttribute('data-levels', ids.join(','));
        await expect(usage).toContainText(kindLabel[kind]);
      }
    }
  }

  const play = night.getByRole('button', { name: '过场曲 月下水岸' });
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await expect(play).toHaveText('暂停月下水岸');
  await expect.poll(async () => page.evaluate(() => (document.querySelector('#review-bgm') as HTMLAudioElement | null)?.src ?? '')).toMatch(/\/audio\/avg-night-water-suno-v1\.ogg$/);
  expect(await page.evaluate(() => {
    const audio = document.querySelector('#review-bgm') as HTMLAudioElement;
    return { loop: audio.loop, volume: audio.volume, paused: audio.paused };
  })).toEqual({ loop: true, volume: 1, paused: false });
  const grove = page.locator('#bgm-combat .bgm-entry[data-stem="moonlit-grove"] button.bgm');
  await grove.click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await expect(grove).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => page.evaluate(() => (document.querySelector('#review-bgm') as HTMLAudioElement | null)?.src ?? '')).toMatch(/\/audio\/moonlit-grove\.ogg$/);
  await grove.click();
  await expect(grove).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => (document.querySelector('#review-bgm') as HTMLAudioElement).paused)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto('/review/enemies.html');
  await expect(page.locator('nav a[href="music.html"]')).toHaveText('背景音乐');
});

test('lukan rig masters stay byte-identical in the review publish', () => {
  const names = [
    '1-monster-body.webp',
    '1-monster-crown-back.webp',
    '1-monster-ear-left.webp',
    '1-monster-ear-right.webp',
    '1-monster-head-blink.webp',
    '1-monster-head-talk-half.webp',
    '1-monster-head-talk.webp',
    '1-monster-head.webp',
    '1-monster-tail.webp',
    'rig-meta.json',
  ];
  const art = resolve('art/review/rigs/1-monster');
  const published = resolve('public/review/rigs/1-monster');
  expect(readdirSync(art).sort()).toEqual(names);
  expect(readdirSync(published).sort()).toEqual(names);
  const digest = (folder: string, name: string) => createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex');
  for (const name of names) expect(digest(published, name)).toBe(digest(art, name));
  expect(readFileSync(resolve('public/review/live2d-test.html'), 'utf8')).toBe(readFileSync(resolve('art/review/live2d-test.html'), 'utf8'));
  const rig = JSON.parse(readFileSync(resolve(art, 'rig-meta.json'), 'utf8')) as { zOrder: { id: string, file: string }[] };
  expect(rig.zOrder.map(layer => layer.id)).toEqual(['tail', 'body', 'crownBack', 'earLeft', 'earRight', 'head']);
  expect(rig.zOrder.find(layer => layer.id === 'crownBack')?.file).toBe('1-monster-crown-back.webp');
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain('1-monster-crown-back.webp');
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain("{ id: '2-monster', num: '02', name: '门赫特' }");
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain("{ id: '7-monster', num: '07', name: '不知火' }");
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain("{ id: '8-monster', num: '08', name: '阿斯蒙蒂斯' }");
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain("{ id: '20-monster', num: '20', name: '科斯莫斯' }");
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain('01 卢坎至 20 科斯莫斯');
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain('id="breath" type="range" min="0" max="2" step="0.01" value="0.5"');
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain('id="breath-rate" type="range" min="0.4" max="2.5" step="0.01" value="1"');
  expect(readFileSync(resolve('public/review/rig-breath.js'), 'utf8')).toContain('IDLE_BREATH_AMP');
});

test('monster rig masters 02-20 stay byte-identical in the review publish', () => {
  const rigs = {
    '2-monster': ['2-monster-bandages.webp', '2-monster-body.webp', '2-monster-head-blink.webp', '2-monster-head-talk-half.webp', '2-monster-head-talk.webp', '2-monster-head.webp', 'rig-meta.json'],
    '3-monster': ['3-monster-body.webp', '3-monster-coat-back.webp', '3-monster-coat-left.webp', '3-monster-coat-right.webp', '3-monster-head-blink.webp', '3-monster-head-talk-half.webp', '3-monster-head-talk.webp', '3-monster-head.webp', 'rig-meta.json'],
    '4-monster': ['4-monster-body.webp', '4-monster-cape-back.webp', '4-monster-ear-left.webp', '4-monster-ear-right.webp', '4-monster-head-blink.webp', '4-monster-head-talk-half.webp', '4-monster-head-talk.webp', '4-monster-head.webp', 'rig-meta.json'],
    '5-monster': ['5-monster-body.webp', '5-monster-coat-back.webp', '5-monster-coat-left.webp', '5-monster-coat-right.webp', '5-monster-head-blink.webp', '5-monster-head-talk-half.webp', '5-monster-head-talk.webp', '5-monster-head.webp', 'rig-meta.json'],
    '6-monster': ['6-monster-body.webp', '6-monster-coat-back.webp', '6-monster-coat-left.webp', '6-monster-coat-right.webp', '6-monster-ear-left.webp', '6-monster-head-blink.webp', '6-monster-head-talk-half.webp', '6-monster-head-talk.webp', '6-monster-head.webp', 'rig-meta.json'],
    '7-monster': ['7-monster-body.webp', '7-monster-ear-left.webp', '7-monster-ear-right.webp', '7-monster-head-blink.webp', '7-monster-head-talk-half.webp', '7-monster-head-talk.webp', '7-monster-head.webp', '7-monster-tail.webp', 'rig-meta.json'],
    '8-monster': ['8-monster-body.webp', '8-monster-cape.webp', '8-monster-head-blink.webp', '8-monster-head-talk-half.webp', '8-monster-head-talk.webp', '8-monster-head.webp', 'rig-meta.json'],
    '9-monster': ['9-monster-body.webp', '9-monster-head-blink.webp', '9-monster-head-talk-half.webp', '9-monster-head-talk.webp', '9-monster-head.webp', '9-monster-tail.webp', '9-monster-wing-left.webp', '9-monster-wing-right.webp', 'rig-meta.json'],
    '10-monster': ['10-monster-body.webp', '10-monster-cape.webp', '10-monster-head-blink.webp', '10-monster-head-talk-half.webp', '10-monster-head-talk.webp', '10-monster-head.webp', 'rig-meta.json'],
    '11-monster': ['11-monster-body.webp', '11-monster-haori-left.webp', '11-monster-haori-right.webp', '11-monster-head-blink.webp', '11-monster-head-talk-half.webp', '11-monster-head-talk.webp', '11-monster-head.webp', 'rig-meta.json'],
    '12-monster': ['12-monster-body.webp', '12-monster-cardigan-left.webp', '12-monster-cardigan-right.webp', '12-monster-ear-left.webp', '12-monster-ear-right.webp', '12-monster-head-blink.webp', '12-monster-head-talk-half.webp', '12-monster-head-talk.webp', '12-monster-head.webp', 'rig-meta.json'],
    '13-monster': ['13-monster-body.webp', '13-monster-ear-left.webp', '13-monster-ear-right.webp', '13-monster-head-blink.webp', '13-monster-head-talk-half.webp', '13-monster-head-talk.webp', '13-monster-head.webp', '13-monster-toga-back.webp', '13-monster-toga-front.webp', 'rig-meta.json'],
    '14-monster': ['14-monster-body.webp', '14-monster-cape.webp', '14-monster-head-blink.webp', '14-monster-head-talk-half.webp', '14-monster-head-talk.webp', '14-monster-head.webp', 'rig-meta.json'],
    '15-monster': ['15-monster-body.webp', '15-monster-coat-back.webp', '15-monster-coat-left.webp', '15-monster-coat-right.webp', '15-monster-head-blink.webp', '15-monster-head-talk-half.webp', '15-monster-head-talk.webp', '15-monster-head.webp', 'rig-meta.json'],
    '16-monster': ['16-monster-body.webp', '16-monster-head-blink.webp', '16-monster-head-talk-half.webp', '16-monster-head-talk.webp', '16-monster-head.webp', '16-monster-wing-left.webp', '16-monster-wing-right.webp', 'rig-meta.json'],
    '17-monster': ['17-monster-body.webp', '17-monster-hair-back.webp', '17-monster-head-blink.webp', '17-monster-head-talk-half.webp', '17-monster-head-talk.webp', '17-monster-head.webp', 'rig-meta.json'],
    '18-monster': ['18-monster-body.webp', '18-monster-coat-back.webp', '18-monster-coat-left.webp', '18-monster-coat-right.webp', '18-monster-ear-left.webp', '18-monster-ear-right.webp', '18-monster-head-blink.webp', '18-monster-head-talk-half.webp', '18-monster-head-talk.webp', '18-monster-head.webp', '18-monster-mane-back.webp', '18-monster-mane.webp', 'rig-meta.json'],
    '19-monster': ['19-monster-body.webp', '19-monster-coat-back.webp', '19-monster-coat-left.webp', '19-monster-coat-right.webp', '19-monster-head-blink.webp', '19-monster-head-talk-half.webp', '19-monster-head-talk.webp', '19-monster-head.webp', '19-monster-toga-front.webp', '19-monster-wing-left.webp', '19-monster-wing-right.webp', 'rig-meta.json'],
    '20-monster': ['20-monster-body.webp', '20-monster-cape.webp', '20-monster-head-blink.webp', '20-monster-head-talk-half.webp', '20-monster-head-talk.webp', '20-monster-head.webp', 'rig-meta.json'],
  };
  const digest = (folder: string, name: string) => createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex');
  for (const [id, names] of Object.entries(rigs)) {
    const art = resolve('art/review/rigs', id);
    const published = resolve('public/review/rigs', id);
    expect(readdirSync(art).sort()).toEqual(names);
    expect(readdirSync(published).sort()).toEqual(names);
    for (const name of names) expect(digest(published, name)).toBe(digest(art, name));
  }
});

test('lukan live2d preview is one click from review and renders', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  let watch = false;
  page.on('pageerror', error => { if (watch) errors.push(error.message); });
  page.on('console', message => {
    if (!watch || message.type() !== 'error') return;
    if (message.location().url.includes('favicon.ico')) return;
    errors.push(message.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const name of ['rewards', 'enemies', 'music']) {
    await page.goto(`/review/${name}.html`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('nav a[href="live2d-test.html"]')).toHaveText('魔物动态');
  }
  await page.goto('/review/rewards.html', { waitUntil: 'domcontentloaded' });
  watch = true;
  await page.locator('nav a[href="live2d-test.html"]').click();
  await expect(page).toHaveURL(/\/review\/live2d-test\.html$/);
  await expect(page.locator('nav a[aria-current="page"]')).toHaveText('魔物动态');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#status')).not.toContainText('失败');
  expect(await page.evaluate(() => (window as unknown as { __rigPose: () => { renderer: string } }).__rigPose().renderer)).toBe('WebGL');
  await expect(page.locator('#tail')).toHaveValue('16');
  await expect(page.locator('#tail')).toHaveAttribute('max', '36');
  await expect(page.locator('#tail-out')).toHaveText('16.0°');
  expect(await page.locator('.actions button').evaluateAll(nodes => nodes.map(node => node.id))).toEqual(['talk', 'blink-once', 'twitch', 'tail-flick', 'pause']);
  const stage = page.locator('#stage');
  await expect(stage).toBeVisible();
  const painted = await stage.evaluate((canvas: HTMLCanvasElement) => {
    const probe = document.createElement('canvas');
    probe.width = canvas.width;
    probe.height = canvas.height;
    const context = probe.getContext('2d');
    if (!context) return { pixels: 0, width: canvas.width, height: canvas.height };
    context.drawImage(canvas, 0, 0);
    const data = context.getImageData(0, 0, probe.width, probe.height).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 16) pixels++;
    return { pixels, width: canvas.width, height: canvas.height };
  });
  expect(painted.width).toBeGreaterThan(100);
  expect(painted.height).toBeGreaterThan(100);
  expect(painted.pixels).toBeGreaterThan(200);
  await expect(page.locator('#show-bones')).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: '显示骨骼' })).not.toBeChecked();

  const chain = await page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    const weights = (window as unknown as { __tailWeights: (x: number, y: number) => { w: number[], sum: number, pin: number } }).__tailWeights;
    const bend = weights(606, 808);
    const beside = weights(610, 812);
    const root = weights(522, 526);
    const mid = weights(559, 571);
    let jump = 0;
    for (let k = 0; k < bend.w.length; k++) jump = Math.max(jump, Math.abs(bend.w[k] - beside.w[k]));
    const debug = (window as unknown as { __rigDebug: { pose: (next: { mood?: string, tail?: number, pause?: boolean, zero?: boolean, phase?: number, release?: boolean }) => void } }).__rigDebug;
    debug.pose({ mood: 'idle', tail: 0, pause: true, zero: true, phase: 0 });
    for (let i = 0; i < 6; i++) await sleep();
    const probe = (window as unknown as { __tailProbe: () => { maxMove: number, bones: number, anchor: number, near: number, root: number, len: number } }).__tailProbe();
    debug.pose({ tail: 16, pause: false, release: true });
    return { bend, root, mid, jump, probe };
  });
  expect(chain.probe.bones).toBe(5);
  expect(chain.probe.len).toBeGreaterThan(350);
  expect(Math.abs(chain.bend.sum - 1)).toBeLessThan(1e-4);
  expect(Math.abs(chain.bend.w[2] - chain.bend.w[3])).toBeLessThan(0.08);
  expect(chain.bend.w[2]).toBeGreaterThan(0.3);
  expect(chain.jump).toBeLessThan(0.05);
  expect(chain.root.w[0]).toBeGreaterThan(0.9);
  expect(chain.root.pin).toBeGreaterThan(0.99);
  expect(chain.mid.w[0]).toBeGreaterThan(chain.mid.w[1]);
  expect(chain.probe.maxMove).toBeLessThan(0.35);
  expect(chain.probe.root).toBeLessThan(0.75);
  expect(chain.probe.near).toBeLessThan(4);
  expect(chain.probe.anchor).toBeLessThan(4);

  const wave = await page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    let prod = 0, e0 = 0, e4 = 0, n = 0;
    for (let i = 0; i < 70; i++) {
      await sleep();
      const theta = (window as unknown as { __tailProbe: () => { theta: number[] } }).__tailProbe().theta;
      prod += theta[0] * theta[4];
      e0 += theta[0] * theta[0];
      e4 += theta[4] * theta[4];
      n += 1;
    }
    return { prod: prod / n, rms0: Math.sqrt(e0 / n), rms4: Math.sqrt(e4 / n) };
  });
  expect(wave.rms0).toBeGreaterThan(0.08);
  expect(wave.rms4).toBeGreaterThan(0.08);
  expect(wave.prod).toBeLessThan(0);

  await page.getByRole('button', { name: '悲伤 / 失落（飞机耳）' }).click();
  await expect.poll(() => page.evaluate(() => {
    const pose = (window as unknown as { __rigPose: () => { earBaseL: number, earBaseR: number, tailBias: number, tailOmega: number, tailAmp: number, separation: number } }).__rigPose();
    const probe = (window as unknown as { __tailProbe: () => { anchor: number, near: number, root: number } }).__tailProbe();
    return {
      earL: pose.earBaseL < -30,
      earR: pose.earBaseR > 30,
      tail: pose.tailBias < -15,
      slow: pose.tailOmega < 1.05 && pose.tailOmega > 0.7,
      small: pose.tailAmp < 0.35,
      separation: pose.separation < 0.05,
      anchor: probe.root < 0.75 && probe.near < 4 && probe.anchor < 4,
    };
  })).toEqual({ earL: true, earR: true, tail: true, slow: true, small: true, separation: true, anchor: true });

  await page.locator('#tilt').fill('14');
  await expect(page.locator('#tilt-out')).toHaveText('14.0°');
  await expect.poll(() => page.evaluate(() => {
    const pose = (window as unknown as { __rigPose: () => { sad: number, droop: number, droopY: number, tilt: number } }).__rigPose();
    const droopDeg = pose.droop * 180 / Math.PI;
    return pose.tilt === 14
      && pose.sad > 0.98
      && Math.abs(droopDeg - 7 * pose.sad) < 0.02
      && Math.abs(pose.droopY - 8 * pose.sad) < 0.02;
  })).toBe(true);

  await page.getByRole('button', { name: '开心（活跃摇尾）' }).click();
  await expect.poll(() => page.evaluate(() => {
    const pose = (window as unknown as { __rigPose: () => { tailBias: number, tailOmega: number, tailAmp: number, separation: number, happy: number } }).__rigPose();
    const probe = (window as unknown as { __tailProbe: () => { anchor: number, near: number, root: number, tipY: number, tipX: number, rootX: number, rootY: number, len: number } }).__tailProbe();
    return {
      tail: pose.tailBias > 12,
      fast: pose.tailOmega > 6.4,
      wide: pose.tailAmp > 1.45,
      happy: pose.happy > 0.9,
      separation: pose.separation < 0.05,
      anchor: probe.root < 0.75 && probe.near < 4 && probe.anchor < 4,
      tip: probe.tipY > 880 && probe.tipX < 530 && probe.len > 350,
      rootAtHip: Math.hypot(probe.rootX - 522, probe.rootY - 526) < 2,
    };
  })).toEqual({ tail: true, fast: true, wide: true, happy: true, separation: true, anchor: true, tip: true, rootAtHip: true });

  await page.locator('#tail').fill('36');
  await expect(page.locator('#tail-out')).toHaveText('36.0°');
  const extremes = await page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    const read = () => {
      const probe = (window as unknown as { __tailProbe: () => { anchor: number, near: number, root: number } }).__tailProbe();
      return Math.max(probe.anchor, probe.near, probe.root);
    };
    let worst = 0;
    for (let i = 0; i < 70; i++) {
      await sleep();
      worst = Math.max(worst, read());
    }
    (document.querySelector('#tail-flick') as HTMLButtonElement).click();
    let sawFlick = false;
    for (let i = 0; i < 80; i++) {
      await sleep();
      worst = Math.max(worst, read());
      const spring = (window as unknown as { __rigPose: () => { tailSpring: number } }).__rigPose().tailSpring;
      if (Math.abs(spring) > 0.12) sawFlick = true;
    }
    return { worst, sawFlick };
  });
  expect(extremes.sawFlick).toBe(true);
  expect(extremes.worst).toBeLessThan(4);

  await page.locator('#show-bones').check();
  await expect.poll(() => page.locator('#bones').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context) return 0;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 20) pixels++;
    return pixels;
  })).toBeGreaterThan(20);
  await page.locator('#show-bones').uncheck();
  await expect.poll(() => page.locator('#bones').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context) return 1;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 32) if (data[i] > 20) pixels++;
    return pixels;
  })).toBe(0);

  const whip = await page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    const debug = (window as unknown as { __rigDebug: { pose: (next: { mood?: string, tail?: number, pause?: boolean, zero?: boolean, phase?: number, release?: boolean }) => void } }).__rigDebug;
    debug.pose({ mood: 'idle', tail: 0, pause: true, zero: true, phase: 0 });
    for (let i = 0; i < 4; i++) await sleep();
    (document.querySelector('#tail-flick') as HTMLButtonElement).click();
    let peak0 = 0, peak4 = 0, sawTip = false, root = 0;
    for (let i = 0; i < 100; i++) {
      await sleep();
      const probe = (window as unknown as { __tailProbe: () => { theta: number[], root: number, near: number, anchor: number } }).__tailProbe();
      peak0 = Math.max(peak0, Math.abs(probe.theta[0]));
      peak4 = Math.max(peak4, Math.abs(probe.theta[4]));
      if (Math.abs(probe.theta[4]) > 0.05) sawTip = true;
      root = Math.max(root, probe.root, probe.near, probe.anchor);
    }
    debug.pose({ mood: 'happy', tail: 36, pause: false, release: true });
    return { peak0, peak4, sawTip, root };
  });
  expect(whip.peak0).toBeGreaterThan(0.12);
  expect(whip.peak4).toBeGreaterThan(0.08);
  expect(whip.sawTip).toBe(true);
  expect(whip.root).toBeLessThan(4);

  await page.getByRole('button', { name: '说话口型' }).click();
  await expect(page.getByRole('button', { name: '说话口型' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '抖一下耳朵' }).click();
  await page.getByRole('button', { name: '眨眼' }).click();
  await page.getByRole('button', { name: '暂停' }).click();
  await expect(page.getByRole('button', { name: '继续' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '重置默认' }).click();
  await expect(page.getByRole('button', { name: '平时（立耳）' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '说话口型' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#airplane')).toHaveValue('42');
  await expect(page.locator('#tail')).toHaveValue('16');
  await expect(page.locator('#tail-out')).toHaveText('16.0°');

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('lukan live2d canvas fallback keeps the five-bone tail attached', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (message.location().url.includes('favicon.ico')) return;
    errors.push(message.text());
  });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, attrs?: CanvasRenderingContext2DSettings) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return original.call(this, type, attrs);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/review/live2d-test.html');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#status')).not.toContainText('失败');
  expect(await page.evaluate(() => (window as unknown as { __rigPose: () => { renderer: string } }).__rigPose().renderer)).toBe('Canvas2D');
  const painted = await page.locator('#stage').evaluate((canvas: HTMLCanvasElement) => {
    const probe = document.createElement('canvas');
    probe.width = canvas.width;
    probe.height = canvas.height;
    const context = probe.getContext('2d');
    if (!context) return 0;
    context.drawImage(canvas, 0, 0);
    const data = context.getImageData(0, 0, probe.width, probe.height).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 16) pixels++;
    return pixels;
  });
  expect(painted).toBeGreaterThan(200);
  await expect.poll(() => page.evaluate(() => {
    const probe = (window as unknown as { __tailProbe: () => { bones: number, root: number, near: number, anchor: number, rootX: number, rootY: number } }).__tailProbe();
    return probe.bones === 5 && probe.root < 0.75 && probe.near < 4 && probe.anchor < 4 && Math.hypot(probe.rootX - 522, probe.rootY - 526) < 2;
  })).toBe(true);
  await page.getByRole('button', { name: '开心（活跃摇尾）' }).click();
  await page.locator('#show-bones').check();
  await expect.poll(() => page.locator('#bones').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context) return 0;
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let pixels = 0;
    for (let i = 3; i < data.length; i += 24) if (data[i] > 20) pixels++;
    return pixels;
  })).toBeGreaterThan(10);
  expect(errors).toEqual([]);
  await context.close();
});

test('live2d preview switches from 卢坎 to the other published monster rigs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#cast button')).toHaveCount(20);
  await expect(page.locator('#cast button[aria-pressed="true"]')).toHaveText('01 卢坎');
  await expect(page.locator('#page-lead')).toContainText('01 卢坎至 20 科斯莫斯');
  for (const [label, rig] of [['02 门赫特', '2-monster'], ['04 卢希安', '4-monster'], ['06 涅里翁', '6-monster'], ['07 不知火', '7-monster'], ['08 阿斯蒙蒂斯', '8-monster'], ['09 维斯珀', '9-monster'], ['12 奥里昂', '12-monster'], ['13 泽菲尔', '13-monster'], ['17 塞莱斯特', '17-monster'], ['18 卡穆伊', '18-monster'], ['20 科斯莫斯', '20-monster']] as const) {
    await page.getByRole('button', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`[?&]rig=${rig}`));
    await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
    await expect(page.locator('#status')).not.toContainText('失败');
    await expect(page.locator('#page-title')).toContainText(label.slice(3));
    const painted = await page.locator('#stage').evaluate((canvas: HTMLCanvasElement) => {
      const probe = document.createElement('canvas');
      probe.width = canvas.width;
      probe.height = canvas.height;
      const context = probe.getContext('2d');
      if (!context) return 0;
      context.drawImage(canvas, 0, 0);
      const data = context.getImageData(0, 0, probe.width, probe.height).data;
      let pixels = 0;
      for (let i = 3; i < data.length; i += 16) if (data[i] > 16) pixels++;
      return pixels;
    });
    expect(painted).toBeGreaterThan(200);
  }
  expect(errors).toEqual([]);
});

test('live2d panel hides ear controls on 康拉德 and keeps 塞莱斯特 mist unclipped', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html?rig=3-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#twitch')).toBeHidden();
  await expect(page.locator('#airplane-row')).toBeHidden();
  await expect(page.locator('#tail-flick')).toHaveText('拂动衣摆');
  await expect(page.locator('#tail-amp-label')).toHaveText('衣摆幅度');
  await expect(page.getByRole('button', { name: '平时（待机）' })).toBeVisible();
  await expect(page.locator('#layer-list')).toContainText('左衣摆');
  await expect(page.locator('#layer-list')).toContainText('后衣摆');
  await expect(page.locator('#layer-list')).not.toContainText('尾巴');
  await expect(page.locator('#layer-list')).not.toContainText('coatBack');

  await page.goto('/review/live2d-test.html?rig=16-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#tail-flick')).toHaveText('扇一下翅膀');
  await expect(page.locator('#tail-amp-label')).toHaveText('振翅幅度');

  await page.goto('/review/live2d-test.html?rig=17-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#tail-flick')).toHaveText('扰动一下');
  await expect(page.locator('#tail-amp-label')).toHaveText('雾气扰动');
  await expect(page.locator('#layer-list')).toContainText('雾气');
  await expect(page.locator('#layer-list')).not.toContainText('尾巴');

  await page.goto('/review/live2d-test.html?rig=18-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#layer-list')).toContainText('后鬃');
  await expect(page.locator('#layer-list')).toContainText('鬃毛');
  await expect(page.locator('#layer-list')).toContainText('后衣摆');
  await expect(page.locator('#layer-list')).not.toContainText('尾巴');
  await expect(page.locator('#layer-list')).not.toContainText('maneBack');
  await expect(page.locator('#layer-list')).not.toContainText('coatBack');
  await expect(page.locator('#tail-flick')).toHaveText('拂动衣摆');

  await page.goto('/review/live2d-test.html?rig=17-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await page.locator('#tail-flick').click();
  const mist = await page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 24; i++) await sleep();
    const canvas = document.querySelector('#stage') as HTMLCanvasElement;
    const probe = document.createElement('canvas');
    probe.width = canvas.width;
    probe.height = canvas.height;
    const context = probe.getContext('2d');
    if (!context) return { covered: 0, source: 0, topReach: 99, longestCut: 99 };
    context.drawImage(canvas, 0, 0);
    const rendered = context.getImageData(0, 0, probe.width, probe.height);
    const sourceImage = new Image();
    sourceImage.src = 'rigs/17-monster/17-monster-hair-back.webp';
    await sourceImage.decode();
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = 864;
    sourceCanvas.height = 1152;
    const sourceContext = sourceCanvas.getContext('2d');
    if (!sourceContext) return { covered: 0, source: 0, topReach: 99, longestCut: 99 };
    sourceContext.drawImage(sourceImage, 0, 0);
    const source = sourceContext.getImageData(0, 0, 864, 1152);
    const scale = Math.min(canvas.width / 864, canvas.height / 1152) * 0.98;
    const ox = (canvas.width - 864 * scale) / 2;
    const oy = (canvas.height - 1152 * scale) / 2;
    const sample = (data: Uint8ClampedArray, width: number, x: number, y: number) => {
      const px = Math.max(0, Math.min(width - 1, Math.round(x)));
      const py = Math.max(0, Math.min(rendered.height - 1, Math.round(y)));
      return data[(py * width + px) * 4 + 3]!;
    };
    let sourceCount = 0, covered = 0, topReach = canvas.height, longestCut = 0, run = 0;
    for (let y = 0; y < 210; y += 3) {
      for (let x = 430; x < 710; x += 3) {
        if (source.data[(y * 864 + x) * 4 + 3]! < 28) continue;
        sourceCount += 1;
        const cx = ox + x * scale;
        const cy = oy + y * scale;
        let hit = false;
        for (let dy = -28; dy <= 28 && !hit; dy++) {
          for (let dx = -28; dx <= 28; dx++) {
            if (sample(rendered.data, rendered.width, cx + dx, cy + dy) > 18) { hit = true; break; }
          }
        }
        if (hit) {
          covered += 1;
          run = 0;
        } else {
          run += 1;
          longestCut = Math.max(longestCut, run);
        }
        if (hit) topReach = Math.min(topReach, cy);
      }
    }
    return { covered, source: sourceCount, topReach, longestCut, ratio: sourceCount ? covered / sourceCount : 0 };
  });
  expect(mist.source).toBeGreaterThan(400);
  expect(mist.ratio).toBeGreaterThan(0.9);
  expect(mist.topReach).toBeLessThan(48);
  expect(mist.longestCut).toBeLessThan(12);
  expect(errors).toEqual([]);
});

test('live2d kamui mane trails a manual head tilt', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html?rig=18-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await page.locator('#tilt').fill('14');
  await expect(page.locator('#tilt-out')).toHaveText('14.0°');
  await expect.poll(() => page.evaluate(() => {
    const pose = (window as unknown as { __rigPose: () => { headRot: number, hairFollow: number, hairTip: number, tilt: number } }).__rigPose();
    return pose.tilt === 14 && Number.isFinite(pose.headRot) && Number.isFinite(pose.hairFollow);
  })).toBe(true);
  const trail = await page.evaluate(async () => {
    const samples: { headRot: number, hairFollow: number, hairTip: number }[] = [];
    for (let i = 0; i < 18; i++) {
      await new Promise(requestAnimationFrame);
      samples.push((window as unknown as { __rigPose: () => { headRot: number, hairFollow: number, hairTip: number } }).__rigPose());
    }
    const lag = samples.map(sample => Math.abs(sample.headRot - sample.hairFollow));
    const tips = samples.map(sample => Math.abs(sample.hairTip));
    return {
      maxLag: Math.max(...lag),
      maxTip: Math.max(...tips),
      moving: samples.some(sample => Math.abs(sample.headRot) > 0.01),
    };
  });
  expect(trail.moving).toBe(true);
  expect(trail.maxLag).toBeGreaterThan(0.002);
  expect(trail.maxTip).toBeGreaterThan(0.004);
  expect(errors).toEqual([]);
});

test('live2d 凯尔 canvas-edge wings and white robe layers keep moving', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html?rig=19-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#status')).not.toContainText('失败');
  await expect(page.locator('#page-title')).toContainText('凯尔');
  await expect(page.locator('#tail-flick')).toHaveText('扇一下翅膀');
  await expect(page.locator('#tail-amp-label')).toHaveText('振翅幅度');
  await expect(page.locator('#layer-list')).toContainText('左翼');
  await expect(page.locator('#layer-list')).toContainText('右翼');
  await expect(page.locator('#layer-list')).toContainText('左衣摆');
  await expect(page.locator('#layer-list')).toContainText('右衣摆');
  await expect(page.locator('#layer-list')).toContainText('后衣摆');
  await expect(page.locator('#layer-list')).toContainText('托加前摆');
  await expect(page.locator('#layer-list')).not.toContainText('尾巴');
  await expect(page.locator('#layer-list')).not.toContainText('wingLeft');
  await expect(page.locator('#layer-list')).not.toContainText('coatLeft');
  await expect(page.locator('#layer-list')).not.toContainText('togaFront');

  type SkinProbe = { layerId: string, material: string, maxMove: number, wingOpen: number };
  const sample = async () => page.evaluate(async () => {
    const sleep = () => new Promise(requestAnimationFrame);
    const peak: Record<string, number> = {};
    for (let i = 0; i < 36; i++) {
      await sleep();
      const probes = (window as unknown as { __skinProbes: () => SkinProbe[] }).__skinProbes();
      for (const probe of probes) peak[probe.layerId] = Math.max(peak[probe.layerId] ?? 0, probe.maxMove);
    }
    return peak;
  });

  const idle = await sample();
  expect(idle.wingLeft).toBeGreaterThan(1);
  expect(idle.wingRight).toBeGreaterThan(1);
  expect(idle.coatLeft).toBeGreaterThan(0.4);
  expect(idle.coatRight).toBeGreaterThan(0.4);
  expect(idle.coatBack).toBeGreaterThan(0.2);
  expect(idle.togaFront).toBeGreaterThan(0.4);

  await page.locator('#tail-flick').click();
  const flapOpen = await page.evaluate(async () => {
    let peak = 0;
    for (let i = 0; i < 18; i++) {
      await new Promise(requestAnimationFrame);
      const probes = (window as unknown as { __skinProbes: () => SkinProbe[] }).__skinProbes();
      for (const probe of probes) if (probe.material === 'wing') peak = Math.max(peak, probe.wingOpen);
    }
    return peak;
  });
  expect(flapOpen).toBeGreaterThan(6);
  const flap = await sample();
  expect(flap.wingLeft).toBeGreaterThan(4);
  expect(flap.wingRight).toBeGreaterThan(4);

  await page.goto('/review/live2d-test.html?rig=9-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await page.locator('#tail-flick').click();
  const vesper = await sample();
  expect(vesper.wingLeft).toBeGreaterThan(4);
  expect(vesper.wingRight).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

test('game standee keeps 凯尔 canvas-edge wings moving', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.character-form', 'monster');
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
      version: 3, unlocked: 20, cleared: Array.from({ length: 20 }, (_, index) => index + 1),
    }));
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="19"][data-kind="meet"]').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/19-monster/);
  await expect.poll(() => page.locator('#avg-figure-slot .avg-figure-motion').getAttribute('data-rig')).toBe('19-monster');
  const motion = await page.evaluate(async () => {
    const canvas = document.querySelector('#avg-figure-slot .avg-figure-canvas') as HTMLCanvasElement | null;
    if (!canvas) return { changed: 0, frames: 0 };
    const grab = () => {
      const probe = document.createElement('canvas');
      probe.width = canvas.width;
      probe.height = canvas.height;
      const context = probe.getContext('2d');
      if (!context) return null;
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, probe.width, probe.height).data;
    };
    const first = grab();
    if (!first) return { changed: 0, frames: 0 };
    let changed = 0;
    for (let i = 0; i < 24; i++) {
      await new Promise(requestAnimationFrame);
      const next = grab();
      if (!next) continue;
      const y0 = Math.round(canvas.height * 0.08);
      const y1 = Math.round(canvas.height * 0.62);
      const left1 = Math.round(canvas.width * 0.18);
      const right0 = Math.round(canvas.width * 0.82);
      for (let y = y0; y < y1; y += 2) {
        for (let x = 0; x < canvas.width; x += 2) {
          if (x > left1 && x < right0) continue;
          const idx = (y * canvas.width + x) * 4;
          if (Math.abs(next[idx]! - first[idx]!) + Math.abs(next[idx + 3]! - first[idx + 3]!) > 18) changed++;
        }
      }
    }
    return { changed, frames: 24 };
  });
  expect(motion.frames).toBe(24);
  expect(motion.changed).toBeGreaterThan(12);
});

test('live2d breathing defaults to half amplitude and follows personality moods', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await expect(page.locator('#breath')).toHaveValue('0.5');
  await expect(page.locator('#breath-rate')).toHaveValue('1');
  await expect(page.locator('#breath-out')).toHaveText('0.50');
  await expect(page.locator('#breath-note')).toContainText('一半');
  await page.getByRole('button', { name: '害羞' }).click();
  await expect(page.locator('#breath-note')).toContainText('卢坎');
  await expect(page.locator('#breath-rate')).not.toHaveValue('1');
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __rigPose: () => { breathRate: number; breathEmotion: string } }).__rigPose().breathEmotion)).toBe('shy');
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __rigPose: () => { breathRate: number } }).__rigPose().breathRate)).toBeGreaterThan(1.2);

  await page.goto('/review/live2d-test.html?rig=18-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await page.getByRole('button', { name: '生气' }).click();
  await expect(page.locator('#breath-note')).toContainText('卡穆伊');
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __rigPose: () => { breathRate: number } }).__rigPose().breathRate)).toBeGreaterThan(1.4);

  await page.goto('/review/live2d-test.html?rig=20-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  await page.getByRole('button', { name: '害羞' }).click();
  await expect(page.locator('#breath-note')).toContainText('科斯莫斯');
  await expect(page.locator('#breath')).toHaveValue('0.5');
  expect(errors).toEqual([]);
});

test('live2d review drops mouse-follow head tilt and keeps zone taps', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/review/live2d-test.html');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).not.toContain("frame.addEventListener('pointermove'");
  expect(readFileSync(resolve('art/review/live2d-test.html'), 'utf8')).toContain('显示点击区');
  await expect(page.getByRole('checkbox', { name: '显示点击区' })).not.toBeChecked();
  await page.locator('#tilt').fill('0');
  await page.evaluate(() => (window as unknown as { __rigDebug: { pose: (next: { pause?: boolean }) => void } }).__rigDebug.pose({ pause: true }));
  const stage = page.locator('.stage-frame');
  const box = await stage.boundingBox();
  expect(box).toBeTruthy();
  const samples: number[] = [];
  for (const point of [[0.18, 0.22], [0.5, 0.28], [0.82, 0.34], [0.3, 0.7], [0.7, 0.62]] as const) {
    await page.mouse.move(box!.x + box!.width * point[0], box!.y + box!.height * point[1]);
    await page.waitForTimeout(40);
    samples.push(await page.evaluate(() => (window as unknown as { __rigPose: () => { lookRot: number, headRot: number } }).__rigPose().lookRot));
  }
  expect(Math.max(...samples.map(value => Math.abs(value)))).toBeLessThan(0.002);
  expect(errors).toEqual([]);
});

test('live2d zone taps trigger personality reactions without phantom tails or wings', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 1600 });

  const tapZone = async (zone: string) => {
    await page.evaluate(() => (window as unknown as { __rigDebug: { pose: (next: { pause?: boolean }) => void } }).__rigDebug.pose({ pause: true }));
    const point = await page.evaluate(name => (window as unknown as { __rigHit: { clientPoint: (zone: string) => { x: number, y: number } | null } }).__rigHit.clientPoint(name), zone);
    expect(point, `${zone} sample`).toBeTruthy();
    await page.mouse.click(point!.x, point!.y);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __rigHit: { reaction: () => { zone: string | null, note: string } | null } }).__rigHit.reaction()?.zone ?? null)).toBe(zone);
    return page.evaluate(() => (window as unknown as {
      __rigHit: { reaction: () => { zone: string | null, note: string, combo: number, headRot: number, chest: number } | null },
      __rigPose: () => { lookRot: number, headRot: number, blink: number, touchNote: string },
    }).__rigHit.reaction());
  };

  await page.goto('/review/live2d-test.html');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  const lukanZones = await page.evaluate(() => (window as unknown as { __rigHit: { zones: () => string[] } }).__rigHit.zones());
  expect(lukanZones).toEqual(expect.arrayContaining(['head', 'ear', 'face', 'chest', 'tail', 'thigh', 'groin']));
  expect(lukanZones).not.toContain('wing');
  const lukanChest = await tapZone('chest');
  const lukanFace = await tapZone('face');
  const lukanGroin = await tapZone('groin');
  const lukanTail = await tapZone('tail');
  expect(lukanChest?.note).toContain('胸部');
  expect(lukanFace?.note).toContain('脸');
  expect(lukanGroin?.note).toContain('裆部');
  expect(lukanTail?.note).toContain('尾巴');
  expect(new Set([lukanChest?.note, lukanFace?.note, lukanGroin?.note, lukanTail?.note]).size).toBe(4);
  await expect(page.locator('#touch-note')).toContainText('卢坎');
  await page.evaluate(() => (window as unknown as { __rigDebug: { pose: (next: { pause?: boolean }) => void } }).__rigDebug.pose({ pause: false }));
  const chestMotion = await page.evaluate(async () => {
    let peak = 0;
    for (let i = 0; i < 16; i++) {
      await new Promise(requestAnimationFrame);
      const pose = (window as unknown as { __rigPose: () => { lookRot: number } }).__rigPose();
      const reaction = (window as unknown as { __rigHit: { reaction: () => { chest: number, hip: number } | null } }).__rigHit.reaction();
      peak = Math.max(peak, Math.abs(pose.lookRot), Math.abs(reaction?.chest ?? 0), Math.abs(reaction?.hip ?? 0));
    }
    return peak;
  });
  expect(chestMotion).toBeGreaterThan(0.01);

  await page.goto('/review/live2d-test.html?rig=18-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  const kamuiZones = await page.evaluate(() => (window as unknown as { __rigHit: { zones: () => string[] } }).__rigHit.zones());
  expect(kamuiZones).not.toContain('tail');
  expect(kamuiZones).not.toContain('wing');
  const kamuiChest = await tapZone('chest');
  expect(kamuiChest?.note).toContain('卡穆伊');
  expect(kamuiChest?.note).not.toBe(lukanChest?.note);

  await page.goto('/review/live2d-test.html?rig=9-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  const vesperZones = await page.evaluate(() => (window as unknown as { __rigHit: { zones: () => string[] } }).__rigHit.zones());
  expect(vesperZones).toEqual(expect.arrayContaining(['tail', 'wing', 'chest', 'face']));
  const vesperWing = await tapZone('wing');
  const vesperTail = await tapZone('tail');
  expect(vesperWing?.note).toContain('翅膀');
  expect(vesperTail?.note).toContain('尾巴');

  await page.goto('/review/live2d-test.html?rig=3-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  const conradZones = await page.evaluate(() => (window as unknown as { __rigHit: { zones: () => string[] } }).__rigHit.zones());
  expect(conradZones).not.toContain('tail');
  expect(conradZones).not.toContain('wing');

  await page.goto('/review/live2d-test.html?rig=16-monster');
  await page.waitForFunction(() => (window as unknown as { __rigReady?: boolean }).__rigReady === true);
  const pyralisZones = await page.evaluate(() => (window as unknown as { __rigHit: { zones: () => string[] } }).__rigHit.zones());
  expect(pyralisZones).toContain('wing');
  expect(pyralisZones).not.toContain('tail');
  expect(errors).toEqual([]);
});
