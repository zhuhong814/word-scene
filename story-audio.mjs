import {passage} from './core.mjs?v=20261126-1';

export function storySentences(lesson,count){
  return passage(lesson,count).flatMap(([text])=>
    (text.match(/[^.!?]+(?:[.!?]+[”"’']?|$)/g)||[text]).map(sentence=>sentence.trim()).filter(Boolean)
  );
}

export function storyClips(lesson){
  return [
    ...[3,4,5].map(count=>[
      `stories/${lesson.id}/full-${count}`,
      passage(lesson,count).map(([text])=>text).join('\n\n')
    ]),
    ...storySentences(lesson,5).map((text,index)=>[`stories/${lesson.id}/sentence-${index+1}`,text])
  ];
}
