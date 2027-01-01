import { describe, expect, it } from 'vitest'
import { beijingDate, fallbackSchedule, parseGeneratedSchedule, parseScheduleEdit, scheduleContextLine, stripScheduleTags, validateScheduleItems } from './phoneSchedule'
describe('v506 角色日程', () => {
 it('同天解析、排序、去重并校验时间', () => { const x=parseGeneratedSchedule('[{"start":"19:00","title":"吃饭"},{"start":"12:00","title":"午饭"},{"start":"08:00","title":"跑步"},{"start":"08:00","title":"跑步"},{"start":"99:00","title":"坏"}]','c','2027-01-01'); expect(x?.items.map(i=>i.start)).toEqual(['08:00','12:00','19:00']) })
 it('失败走兜底，注入只含正在说话角色且不超过80字', () => { const x=fallbackSchedule('2027-01-01','c'); expect(x.items.length).toBeGreaterThan(3); expect(scheduleContextLine(x, new Date('2027-01-01T11:20:00+08:00').getTime()).length).toBeLessThanOrEqual(80) })
 it('剥掉日程系统行和角色改日程标签并解析改动', () => { expect(stripScheduleTags('好呀【你的日程】现在19:20，正在吃饭。')).toBe('好呀'); expect(parseScheduleEdit('【日程：21:30 去接她】')?.title).toBe('去接她') })
 it('北京时间日期', () => { expect(beijingDate(new Date('2026-12-31T16:30:00Z').getTime())).toBe('2027-01-01') })
 it('非法条目被清掉', () => { expect(validateScheduleItems([{start:'24:00',title:'x'},{start:'10:00',title:'ok'}])).toHaveLength(1) })
})
