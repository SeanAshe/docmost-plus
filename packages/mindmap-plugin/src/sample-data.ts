import { cloneDiagramData } from './tree-ops';
import type { TreeDiagramData } from './types';

export function createDefaultTree(): TreeDiagramData {
  return {
    version: 1,
    root: {
      id: 'root',
      label: '中心主题',
      layout: 'horizontal',
      children: [
        {
          id: 'branch-1',
          label: '核心模块',
          layout: 'vertical',
          children: [
            { id: 'b1-1', label: '子模块 A' },
            { id: 'b1-2', label: '子模块 B' },
          ],
        },
        {
          id: 'branch-2',
          label: '协作流程',
          layout: 'vertical',
          children: [
            {
              id: 'b2-1',
              label: '设计',
              layout: 'inline',
              children: [
                {
                  id: 'b2-2',
                  label: '开发',
                  layout: 'inline',
                  children: [{ id: 'b2-3', label: '发布' }],
                },
              ],
            },
          ],
        },
        {
          id: 'branch-3',
          label: '文档说明',
          layout: 'vertical',
          children: [
            { id: 'b3-1', label: '快速开始' },
            { id: 'b3-2', label: '架构概览' },
          ],
        },
      ],
    },
  };
}

/**
 * Rich organizational tree inspired by the reference diagram,
 * demonstrating all three branch layouts ('horizontal', 'vertical', 'inline').
 */
export const SAMPLE_ORG_TREE: TreeDiagramData = {
  version: 1,
  root: {
    id: 'monarch',
    label: '君主',
    layout: 'horizontal',
    children: [
      {
        id: 'state-council',
        label: '国务院',
        layout: 'horizontal',
        children: [
          {
            id: 'ministry-personnel',
            label: '吏部',
            layout: 'vertical',
            children: [
              { id: 'dept-edu', label: '教化司' },
              { id: 'dept-exam', label: '科举司' },
            ],
          },
          {
            id: 'ministry-rites',
            label: '礼部',
            layout: 'vertical',
            children: [
              { id: 'dept-prop', label: '宣教司' },
              { id: 'dept-astro', label: '监天司' },
              {
                id: 'dept-foreign',
                label: '外务司',
                layout: 'vertical',
                children: [
                  { id: 'bureau-consular', label: '领事局' },
                  { id: 'bureau-broadcast', label: '播务局' },
                ],
              },
            ],
          },
          {
            id: 'ministry-war',
            label: '兵部',
            layout: 'vertical',
            children: [
              { id: 'dept-armory', label: '武库司' },
              { id: 'dept-conscript', label: '兵役司' },
              { id: 'dept-supply', label: '军需司' },
              { id: 'dept-geo', label: '职方司' },
            ],
          },
          {
            id: 'ministry-revenue',
            label: '户部',
            layout: 'vertical',
            children: [
              { id: 'dept-corvee', label: '租役司' },
              {
                id: 'dept-tax',
                label: '税务司',
                layout: 'vertical',
                children: [{ id: 'bureau-customs', label: '海关局' }],
              },
              { id: 'dept-civil', label: '民政司' },
              {
                id: 'dept-agri-commerce',
                label: '农商司',
                layout: 'vertical',
                children: [
                  { id: 'bureau-ic', label: '工商局' },
                  { id: 'bureau-agri', label: '农业局' },
                ],
              },
            ],
          },
          {
            id: 'ministry-works',
            label: '工部',
            layout: 'vertical',
            children: [
              { id: 'dept-transport', label: '交通司' },
              {
                id: 'dept-engineering',
                label: '工司',
                layout: 'vertical',
                children: [
                  { id: 'bureau-water', label: '水利局' },
                  { id: 'bureau-survey', label: '测绘局' },
                  { id: 'bureau-mining', label: '矿业局' },
                ],
              },
            ],
          },
          {
            id: 'ministry-justice',
            label: '刑部',
            layout: 'vertical',
            children: [
              { id: 'dept-prison', label: '狱政司' },
              {
                id: 'dept-police',
                label: '警务司',
                layout: 'vertical',
                children: [
                  { id: 'bureau-public-sec', label: '公安局' },
                  { id: 'bureau-urban', label: '城管局' },
                ],
              },
              { id: 'dept-security', label: '督察司' },
            ],
          },
        ],
      },
      {
        id: 'imperial-clan',
        label: '宗正院',
      },
      {
        id: 'cabinet',
        label: '内阁',
        layout: 'vertical',
        children: [
          { id: 'cab-monarch', label: '君主(军事委员长)' },
          {
            id: 'cab-ministers',
            label: '大臣',
            layout: 'vertical',
            children: [
              { id: 'min-premier', label: '首辅(总理)' },
              { id: 'min-secretaries', label: '部分尚书' },
              { id: 'min-taifu', label: '太傅(科学院总祭酒)' },
              { id: 'min-taiwei', label: '太尉(军事副委员长)' },
            ],
          },
          { id: 'cab-huangmen', label: '黄门' },
          { id: 'cab-shizhong', label: '侍中' },
          {
            id: 'cab-observers',
            label: '列席',
            layout: 'vertical',
            children: [
              { id: 'obs-sikong', label: '司空(参议院长)' },
              { id: 'obs-situ', label: '司徒(检察长)' },
              { id: 'obs-sima', label: '司马(参谋总长)' },
            ],
          },
        ],
      },
      {
        id: 'parliament',
        label: '议院',
        layout: 'vertical',
        children: [
          { id: 'senate', label: '参议院' },
          { id: 'house', label: '众议院' },
        ],
      },
      { id: 'court', label: '法院' },
      { id: 'procuratorate', label: '检察院' },
      {
        id: 'military-commission',
        label: '军事委员会',
        layout: 'vertical',
        children: [
          { id: 'general-staff', label: '参谋部' },
          {
            id: 'intelligence',
            label: '情报部',
            layout: 'vertical',
            children: [
              { id: 'intel-sandfox', label: '沙狐' },
              { id: 'intel-spiritfox', label: '灵狐' },
            ],
          },
          {
            id: 'command',
            label: '司令部',
            layout: 'vertical',
            children: [
              { id: 'cmd-army', label: '大将军' },
              { id: 'cmd-navy', label: '海军大将' },
            ],
          },
        ],
      },
      {
        id: 'academy',
        label: '科学院',
        layout: 'vertical',
        children: [
          { id: 'acad-science', label: '科院' },
          { id: 'acad-humanities', label: '学院' },
        ],
      },
      {
        id: 'local-gov',
        label: '地方',
        layout: 'vertical',
        children: [
          {
            id: 'local-zhou',
            label: '州（长史）',
            layout: 'inline',
            children: [
              {
                id: 'local-jun',
                label: '郡',
                layout: 'inline',
                children: [{ id: 'local-xian', label: '县' }],
              },
            ],
          },
          {
            id: 'local-fu',
            label: '府（府尹）',
            layout: 'inline',
            children: [
              {
                id: 'local-fu-sheng',
                label: '省',
                layout: 'inline',
                children: [{ id: 'local-fu-zhen', label: '镇' }],
              },
            ],
          },
          {
            id: 'local-duhu',
            label: '都护府（都督）',
            layout: 'inline',
            children: [
              {
                id: 'local-duhu-sheng',
                label: '省',
                layout: 'inline',
                children: [{ id: 'local-duhu-zhen', label: '镇' }],
              },
            ],
          },
        ],
      },
    ],
  },
};

export function createSampleOrgTree(): TreeDiagramData {
  return cloneDiagramData(SAMPLE_ORG_TREE);
}
