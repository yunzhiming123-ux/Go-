/*
 * @Author: suziping123 yunzhiming123@gmail.com
 * @Date: 2026-04-08 11:14:56
 * @LastEditors: suziping123 yunzhiming123@gmail.com
 * @LastEditTime: 2026-04-28 15:12:30
 * @FilePath: \实验室基金项目文档\Go语言入门指导\.vitepress\config.mts
 * @Description: 这是默认设置,请设置`customMade`, 打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1FileHeader/wiki/%E9%85%8D%E7%BD%AE
 */
import { defineConfig } from 'vitepress'
import mathjax3 from 'markdown-it-mathjax3'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: "Go语言项目指导",
  description: "指导Go语言入门",
  markdown: {
    config: (md) => {
      md.use(mathjax3)
    }
  },
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Examples', link: '/markdown-examples' }
    ],

    sidebar: [
      {
        text: '我的学习笔记',
        items: [
          { text: 'Markdown Examples', link: '/markdown-examples' },
          { text: 'Runtime API Examples', link: '/api-examples' },
          { text: '深度学习课堂笔记', link: '/dp' },
          { text: '课堂测试笔记' , link: '/dptest' },
        ]
      }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/vuejs/vitepress' }
    ]
  }
})
